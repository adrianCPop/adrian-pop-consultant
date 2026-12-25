'use strict';
// Reads past experience from a CSV, such as a typed RYA logbook. Nothing is guessed silently.
const PastLog=(()=>{
  const names={
    start:['date','dates','startdate','datefrom','fromdate','start'],end:['enddate','dateto','todate','end','finish'],
    boat:['boat','vessel','yacht','vesselname','boatname','yachtname','nameofvessel','nameofyacht'],boatModel:['model','type','vesseltype','boattype','yachttype','class','makeandmodel','typeofvessel'],
    boatLength:['loa','loam','length','lengthm','lengthmetres','lengthoverall'],from:['from','departure','departureport','startport','portfrom'],to:['to','arrival','arrivalport','destination','endport','portto'],
    voyage:['voyage','leg','passage','route','detailsofvoyage','voyagedetails','area','detailsofpassage'],role:['role','capacity','rank','position','roleonboard'],
    days:['days','seadays','daysonboard','daysaboard','noofdays','numberofdays','daysatsea'],miles:['miles','nm','distance','distancenm','nauticalmiles','logged','distancelogged','distancesailed','milesonboard','loggednm','confirmednm'],
    planned:['planned','plannednm','passagelength'],night:['night','nighthours','hoursatnight','nighthrs'],tidal:['tidal','tidalwaters'],overnight:['overnight','overnightpassage'],passageOnly:['passageonly'],passageNM:['passagenm'],small:['under24m','small'],instructor:['instructor','instructors','instructorname','nameofinstructor'],skipperName:['skipper','skippername','skippersname','nameofskipper'],crewNames:['crewnames','crewmembers','namesofcrew'],notes:['notes','remarks','comments','reflections']
  };
  const columns=['Start date','End date','Boat','Model','LOA m','From','To','Role','Days','Miles','Planned NM','Night hours','Tidal','Overnight','Notes','Instructor','Skipper name','Crew names'];
  const template=columns.join(',')+'\r\n2019-07-06,2019-07-13,Example boat,Bavaria 40,12.2,Split,Vis,Crew,7,145,0,4,no,no,Delete this example row,,Example Skipper,First Person; Second Person\r\n';
  const prompt=`Convert my sailing logbook into one CSV file. I will give you photos, scans or text of the pages.

Return only the CSV in a code block, with exactly this header row:
${columns.join(',')}

One row per trip or logbook line. Rules:
- Start date, End date: YYYY-MM-DD. The logbook writes the day first (06/07/19 is 6 July 2019). One-day sails have the same start and end.
- Boat, Model: the boat's name, then its make or type. LOA m: length in metres, number only. Convert feet (1 ft = 0.3048 m).
- From, To: ports. For a round trip repeat the port. Put stops in Notes.
- Role: exactly one of Crew, Watch leader, Skipper. Use Watch leader for mate. Use Crew when it is not stated.
- Days: whole days on board as written. Miles: nautical miles logged, number with a dot for decimals and no thousands separator.
- Planned NM: only if the page gives the length of a single passage, otherwise 0.
- Night hours: number, 0 if not stated. Tidal, Overnight: yes or no. Use no when it is not stated.
- Notes: anything else worth keeping, up to 1500 characters.
- Instructor, Skipper name, Crew names: other people on board as written, without me. Separate several names with a semicolon. Leave empty when they are not named.
- Put a value in double quotes if it contains a comma, a quote or a line break. Double any quote inside it.
- Never invent or estimate a value. Leave text cells empty and use 0 for numbers that are missing.
- Skip totals, page headings and lines carried forward. Keep every other line, in date order, at most 500 rows.

Example row:
2019-07-06,2019-07-13,Example boat,Bavaria 40,12.2,Split,Vis,Crew,7,145,0,4,no,no,"Stops at Hvar, Korcula",,John Example,Ana Example; Mihai Example

After the CSV, list every value you could not read with certainty, with its date, so I can check it.`;
  function table(text){
    text=text.replace(/^\ufeff/,'');
    const head=text.split(/\r?\n/,1)[0],mark=[';','\t',','].map(d=>[d,head.split(d).length]).sort((a,b)=>b[1]-a[1])[0][0];
    const rows=[];let row=[],cell='',quoted=false;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=c}
      else if(c==='"'&&!cell.trim()){quoted=true;cell=''}
      else if(c===mark){row.push(cell);cell=''}
      else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}
      else cell+=c;
    }
    if(quoted)throw Error('A quoted cell is not closed.');
    if(cell||row.length){row.push(cell);rows.push(row)}
    return rows.filter(r=>r.some(v=>v.trim())).map(r=>r.map(v=>v.trim()));
  }
  function day(text,now=new Date()){
    let y,m,d,found=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
    if(found)[y,m,d]=found.slice(1).map(Number);
    else if(found=/^(\d{1,2})[\/. -](\d{1,2})[\/. -](\d{4}|\d{2})$/.exec(text)){
      [d,m,y]=found.slice(1).map(Number); // Day first, as in an RYA logbook.
      if(found[3].length===2)y+=y+2000>now.getUTCFullYear()+1?1900:2000;
    }else return null;
    if(found[0].includes('-')&&found[1].length<4&&found[3].length===2)return null; // 19-07-06 can be read two ways.
    const t=new Date(Date.UTC(y,m-1,d));
    return y>=1950&&t.getUTCMonth()===m-1&&t.getUTCDate()===d?t.toISOString().slice(0,10):null;
  }
  function amount(text){
    if(!text)return 0;
    let t=text.replace(/\s*(nm|miles|m|hrs?|hours|days?)\.?$/i,'').trim();
    t=/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)?t.replaceAll(',',''):t.replace(',','.');
    return /^\d+(\.\d+)?$/.test(t)?Number(t):NaN;
  }
  // Whole known values only. Anything else is reported, never rounded to the nearest guess.
  const flag=text=>/^(y|yes|x|t|tidal|true|1|✓|da)$/i.test(text)?true:/^(|n|no|-|0|false|nu|non-?\s?tidal)$/i.test(text)?false:null;
  const roles={Crew:['crew','crewmember','competentcrew','guest','trainee','student','deckhand','crewtrainee'],'Watch leader':['watchleader','mate','firstmate','secondmate','coskipper'],Skipper:['skipper','captain','master','skipperincharge','instructor']};
  const roleOf=text=>!text?'Crew':Object.keys(roles).find(k=>roles[k].includes(text.toLowerCase().replace(/[^a-z]/g,'')))||null;
  function read(text){
    const [head,...rows]=table(text),at={},errors=[],entries=[],ignored=[];
    if(!head)throw Error('This file is empty.');
    head.forEach((h,i)=>{
      const key=h.toLowerCase().replace(/\(.*?\)/g,'').replace(/[^a-z0-9]/g,''),k=Object.keys(names).find(k=>names[k].includes(key)&&!(k in at));
      if(k)at[k]=i;else if(h)ignored.push(h);
    });
    if(!('start' in at)||!('miles' in at))throw Error('The first row needs at least a Date and a Miles column. Use the template.');
    if(rows.length>500)throw Error('Import up to 500 trips at a time.');
    for(const r of rows)for(const k of ['start','end'])for(const m of (r[at[k]]||'').matchAll(/(?<![\d-])(\d{1,2})[\/.-](\d{1,2})[\/.-]\d{2,4}(?!\d)/g))if(+m[2]>12&&+m[1]<=12)throw Error('The dates look month first ('+m[0]+'). Nothing was read. Change them to YYYY-MM-DD.');
    rows.forEach((r,i)=>{
      const v=k=>k in at?r[at[k]]||'':'',bad=[],range=v('start').split(/\s+(?:-|–|to)\s+|\s*–\s*/i);
      if(r.slice(head.length).some(Boolean))bad.push('it has more cells than the heading. Put values with commas in quotes');
      const start=day(range[0]),end=v('end')?day(v('end')):range[1]?day(range[1]):start;
      if(!start)bad.push('date "'+v('start')+'"');else if(!end||end<start)bad.push('end date');
      const num={};
      for(const [k,max] of [['miles',50000],['days',366],['planned',50000],['night',8784],['boatLength',200]]){num[k]=amount(v(k));if(!(num[k]>=0&&num[k]<=max)||k==='days'&&!Number.isInteger(num[k]))bad.push(k+' "'+v(k)+'"')}
      for(const k of ['miles','planned'])if(/^\d{1,3}\.\d{3}\b/.test(v(k)))bad.push(k+' "'+v(k)+'" could mean thousands');
      const role=roleOf(v('role'));if(!role)bad.push('role "'+v('role')+'"');
      let from=v('from'),to=v('to'),notes=v('notes');
      if(v('voyage')&&!from&&!to){const p=v('voyage').split(/\s+(?:-|–|to)\s+|\s*–\s*/i);if(p.length===2)[from,to]=p;else notes=[v('voyage'),notes].filter(Boolean).join('\n')}
      const row={start,end,boat:v('boat'),boatModel:v('boatModel'),boatLength:num.boatLength,from,to,role,days:num.days,miles:num.miles,planned:num.planned,night:num.night,tidal:flag(v('tidal')),overnight:flag(v('overnight')),small:flag(v('small'))===true||num.boatLength>0&&num.boatLength<24,notes,separate:false,page:null};
      const only=flag(v('passageOnly'));
      if(only===null||(!only&&v('passageNM')))bad.push('Passage only');
      if(only){
        row.passageOnly=true;
        if(v('passageNM'))row.miles=amount(v('passageNM'));
        if(!(row.miles>=0&&row.miles<=50000)||!(row.miles||row.planned))bad.push('passage distance');
      }
      for(const k of ['instructor','skipperName','crewNames'])if(flag(v(k))!==null&&v(k))bad.push(k==='skipperName'?'the Skipper column holds yes/no. Put your role in Role, names in Skipper name':k+' holds yes/no instead of names');
      row.crew=[['instructor','Instructor'],['skipperName','Skipper'],['crewNames','Crew']].flatMap(([k,role])=>v(k).split(/[;\n]/).map(n=>n.trim()).filter(Boolean).map(name=>({name,role}))).filter((p,i,all)=>all.findIndex(x=>x.name.toLowerCase()===p.name.toLowerCase())===i);
      if(row.crew.length>30||row.crew.some(p=>p.name.length>100))bad.push('the people aboard');
      for(const k of ['boat','boatModel','from','to'])if(row[k].length>100)bad.push(k+' is too long');
      for(const k of ['tidal','overnight'])if(row[k]===null)bad.push(k+' "'+v(k)+'"');
      if(notes.length>1500)bad.push('notes are too long');
      if(bad.length)errors.push('Row '+(i+2)+': check '+bad.join(', '));else entries.push(row);
    });
    return {entries,errors,noDays:entries.filter(e=>!e.days).length,noMiles:entries.filter(e=>!e.miles).length,named:entries.filter(e=>e.crew.length).length,ignored};
  }
  return {read,table,day,template,prompt,columns};
})();
if(typeof module!=='undefined')module.exports=PastLog;
