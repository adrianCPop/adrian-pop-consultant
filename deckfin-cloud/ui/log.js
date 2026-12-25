'use strict';
const DeckLog=(()=>{
  const moods=['All smiles','In sync','All hands','Quiet watch','In awe','Worn out'];
  // One goal at a time: the RYA level a person works toward. Figures as published on rya.org.uk, read on 2026-12-25.
  // A course gives the experience asked before the practical course. An exam gives the minimum sea time of the last 10 years.
  // held: what the Coastal exam asks of someone with the Coastal Skipper practical course certificate.
  const labels={miles:'Miles',tidal:'Tidal NM · under 24 m',days:'Sea days',skipperDays:'Skipper days',night:'Night hours',passages:'Passages >60 NM',overnights:'Of these, overnight',skipper:'Of these, skipper'};
  const levels=[
    {id:'day-skipper',name:'Day Skipper',exam:false,source:'https://www.rya.org.uk/course-finder/day-skipper-practical-sailing/',need:{days:5,miles:100,night:4}},
    {id:'coastal-skipper',name:'Coastal Skipper',exam:false,source:'https://www.rya.org.uk/course-finder/coastal-skipper-practical-sailing-course/',need:{days:15,skipperDays:2,miles:300,night:8}},
    {id:'yachtmaster-coastal',name:'Yachtmaster Coastal',exam:true,source:'https://www.rya.org.uk/training/certificates-of-competence/yachtmaster-coastal-exam/',need:{miles:800,tidal:400,days:30,skipperDays:2,night:12},held:{miles:400,tidal:200,days:12}},
    {id:'yachtmaster-offshore',name:'Yachtmaster Offshore',exam:true,source:'https://www.rya.org.uk/training/certificates-of-competence/yachtmaster-offshore-exam/',need:{miles:2500,tidal:1250,days:50,skipperDays:5,passages:5,overnights:2,skipper:2}}];
  // No goal chosen, or one this page does not know: Yachtmaster Offshore, as it always was.
  const level=goal=>levels.find(l=>l.id===goal?.level)||levels[3];
  const targets=goal=>{const l=level(goal),need={...l.need,...(goal?.course?l.held:null)};return Object.keys(l.need).map(k=>[labels[k],k,need[k]])};
  const goalName=goal=>level(goal).name,goals=targets(null);
  function clean(r){
    const text=k=>String(r[k]??'').trim().slice(0, k==='notes'?1500:100);
    const date=text('date');
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Check the log date.');
    for(const k of ['days','miles','planned']){
      if(!Number.isFinite(r[k])||r[k]<0||r[k]>(k==='days'?366:50000))throw Error('Invalid log value for '+k);
    }
    if(!Number.isInteger(r.days))throw Error('Enter whole sea days.');
    const crew=r.crew??[],boatLength=r.boatLength??0;
    if(!Array.isArray(crew)||crew.length>30||!Number.isFinite(boatLength)||boatLength<0||boatLength>200)throw Error('Check boat length and crew size.');
    const members=crew.map(m=>{
      if(!m||typeof m.name!=='string'||!m.name.trim()||m.name.length>100||!['Skipper','First mate','Watch leader','Crew','Guest'].includes(m.role))throw Error('Check crew names and roles.');
      const member={name:m.name.trim(),role:m.role};
      if(m.crewRef){
        if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(m.crewRef))throw Error('Invalid crew reference.');
        member.crewRef=m.crewRef;
      }
      return member;
    });
    const sailingTrip=r.sailingTrip??null;
    if(sailingTrip&&(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(sailingTrip.id)||typeof sailingTrip.name!=='string'||!sailingTrip.name.trim()||sailingTrip.name.length>100))throw Error('Check the sailing trip.');
    const crewMood=r.crewMood??'',crewMoment=r.crewMoment??'';
    if((crewMood!==''&&!moods.includes(crewMood))||typeof crewMoment!=='string'||crewMoment.length>280)throw Error('Check the crew moment.');
    return {date,crewMood,crewMoment:crewMoment.trim(),sailingTrip:sailingTrip?{id:sailingTrip.id,name:sailingTrip.name.trim()}:null,boatModel:text('boatModel'),boatLength,registration:text('registration'),crew:members,boat:text('boat'),from:text('from'),to:text('to'),notes:text('notes'),role:['Crew','Watch leader','Skipper'].includes(r.role)?r.role:'Crew',
      days:r.days,miles:r.miles,planned:r.planned,tidal:r.tidal===true,small:boatLength>0?boatLength<24:r.small===true,overnight:r.overnight===true,confirmed:r.confirmed===true};
  }
  // all: a course asks for experience, whenever it was. An exam asks for the last 10 years.
  function* recent(rows,now,all=false){
    const lower=new Date(now);lower.setUTCHours(0,0,0,0);lower.setUTCFullYear(lower.getUTCFullYear()-10);
    for(const row of rows){
      const r=clean(row),ts=Date.parse(r.date);
      // Night hours are not part of a log entry: the Passport adds them from the track or from what was typed.
      if(r.confirmed&&(all||ts>=lower.getTime())&&ts<=now)yield {...r,night:Number.isFinite(row.night)&&row.night>0?row.night:0};
    }
  }
  function tidalReview(rows,now=Date.now()){
    const out={declared:0,eligible:0,pending:0,large:0};
    for(const r of recent(rows,now)){
      if(!r.tidal)continue;
      out.declared+=r.miles;
      out[r.small?'eligible':r.boatLength>=24?'large':'pending']+=r.miles;
    }
    return out;
  }
  function explain(rows){
    const t=tidalReview(rows),nm=n=>Number(n.toFixed(2))+' NM';
    return [nm(t.declared)+' marked tidal',nm(t.eligible)+' under 24 m',
      t.pending?nm(t.pending)+' need a length or confirmation under 24 m':'',
      t.large?nm(t.large)+' on boats 24 m or longer':''].filter(Boolean).join(' · ');
  }
  function lengthControl(f,length=+f.boatLength.value){
    f.small.disabled=length>0;
    if(length>0)f.small.checked=length<24;
    if(f.boatLength)f.boatLength.oninput=()=>{
      f.small.checked=false;
      lengthControl(f);
    };
  }
  function progress(rows,now=Date.now(),goal=null){
    const out={miles:0,tidal:0,days:0,skipperDays:0,night:0,passages:0,overnights:0,skipper:0};
    const exam=level(goal).exam; // A course does not ask how long the boat was.
    for(const r of recent(rows,now,!exam)){
      out.miles+=r.miles;out.days+=r.days;out.night+=r.night;
      if(r.tidal&&r.small)out.tidal+=r.miles;
      if(r.role==='Skipper'&&(r.small||!exam))out.skipperDays+=r.days;
      if(r.planned>60){
        out.passages++;if(r.overnight)out.overnights++;if(r.role==='Skipper')out.skipper++;
      }
    }
    return out;
  }
  const iso=ts=>new Date(ts).toISOString().slice(0,10);
  function weatherURL(points){
    const p=points[Math.floor(points.length/2)];
    return 'https://archive-api.open-meteo.com/v1/archive?'+new URLSearchParams({
      latitude:p.lat.toFixed(1),longitude:p.lon.toFixed(1),start_date:iso(points[0].ts),end_date:iso(points.at(-1).ts),
      hourly:'temperature_2m,wind_speed_10m,wind_direction_10m',timezone:'GMT',wind_speed_unit:'kn',timeformat:'unixtime'
    });
  }
  function weather(data,points){
    const p=points[Math.floor(points.length/2)],u=data?.hourly_units,h=data?.hourly;
    if(!u||!Array.isArray(h?.time)||!['kn','knots','kt'].includes(u.wind_speed_10m)||u.wind_direction_10m!=='°'||u.temperature_2m!=='°C'||data.utc_offset_seconds!==0)throw Error('Use the linked hourly Open-Meteo JSON in knots and UTC.');
    if(!Number.isFinite(data.latitude)||!Number.isFinite(data.longitude)||Math.abs(data.latitude-p.lat)>.6||Math.abs(data.longitude-p.lon)>.6)throw Error('Weather location does not match this leg.');
    const result=new Map(),num=v=>Number.isFinite(v)?v:null;
    h.time.forEach((v,i)=>{
      const ts=v*1000;
      if(!Number.isFinite(v)||ts<points[0].ts-3599999||ts>points.at(-1).ts)return;
      result.set(ts,{speed:num(h.wind_speed_10m?.[i]),direction:num(h.wind_direction_10m?.[i]),temp:num(h.temperature_2m?.[i])});
    });
    if(!result.size)throw Error('No matching hours in this file.');
    return result;
  }
  function weatherAt(data,ts){return data?.get(Math.floor(ts/3600000)*3600000)??null}
  return {moods,goals,levels,level,targets,goalName,recent,progress,tidalReview,explain,lengthControl,clean,weather,weatherURL,weatherAt};
})();
if(typeof module!=='undefined')module.exports=DeckLog;
