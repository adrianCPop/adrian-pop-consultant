'use strict';
const Adventures=(()=>{
  const formatDate=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const shortDate=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
  function focusRoute(index){highlight=index;drawAtlas()}
  function hover(node,index){
    node.onmouseenter=node.onfocus=()=>focusRoute(index);
    node.onmouseleave=node.onblur=()=>focusRoute(-1);
  }
  async function replay(trip,edit=false){
    if(stays(trip))return;
    focusRoute(-1);showOverview(false);
    if(!same(current,trip))await select(trip);
    if(!same(current,trip))return;
    if(edit){
      document.querySelector('[data-panel="seaLog"]').click();Passage.edit();
      $('momentEditor').scrollIntoView({block:'center'});
      $('logForm').elements.crewMoment.focus({preventScroll:true});
    }else $('tripTitle').scrollIntoView({block:'start'});
  }
  function legButton(leg){
    const {trip,stats,index,points}=leg;
    const link=button('',()=>replay(trip)),dot=el('i','');
    link.className='legLink';
    dot.style.background=routeColor(index);
    link.append(dot,el('strong',label(trip).title),el('b',stats.distance.toFixed(2)+' NM'),
      el('small',formatDate.format(points[0].ts)+' · '+duration(stats.elapsed)));
    hover(link,index);return link;
  }
  function roster(people){
    const names=el('ul','','crewNames');
    for(const {name} of people){
      const parts=name.trim().split(/\s+/);
      const initials=[parts[0],parts.length>1?parts.at(-1):''].map(s=>Array.from(s)[0]||'').join('').toUpperCase();
      const item=el('li',''),face=el('span',initials,'crewFace');
      face.setAttribute('aria-hidden','true');
      item.append(face,el('span',name));names.append(item);
    }
    return names;
  }
  function moments(legs){
    const stories=legs.filter(l=>l.log?.crewMoment||l.log?.crewMood);
    const panel=el('section','','moments'),nav=el('div','','sidehead'),body=el('div','','momentBody');
    body.setAttribute('aria-live','polite');
    nav.append(el('span','Crew moments','kicker'));
    let index=0;
    const count=el('small','');
    function show(){
      const leg=stories[index],log=leg?.log;
      count.textContent=(index+1)+' / '+stories.length;
      body.replaceChildren();
      if(leg){
        const tag=el('div','','momentLine'),dot=el('i','');
        dot.style.background=routeColor(leg.index);
        tag.append(dot,el('small',shortDate.format(leg.points[0].ts)));
        if(log.crewMood)tag.append(el('strong',log.crewMood));
        body.append(tag);
        if(log.crewMoment)body.append(el('p',log.crewMoment));
        hover(body,leg.index);
      }else body.append(el('p','What will you remember about sailing together?'));
    }
    if(stories.length>1){
      const controls=el('div','','momentControls');
      for(const step of [-1,1]){
        const move=button(step<0?'‹':'›',()=>{
          index=(index+step+stories.length)%stories.length;show();
          focusRoute(stories[index].index);
        });
        move.setAttribute('aria-label',step<0?'Previous crew moment':'Next crew moment');
        controls.append(move);if(step<0)controls.append(count);
      }
      controls.onmouseleave=controls.onfocusout=()=>focusRoute(-1);
      nav.append(controls);
    }
    show();panel.append(nav,body);
    if(!viewing){
      const edit=button(stories.length?'Edit this moment':'+ Add a crew moment',()=>replay((stories[index]||legs[0]).trip,true));
      edit.className='momentEdit';panel.append(edit);
    }
    return panel;
  }
  // What the owner can do with a sailed trip, offered on its page.
  const acts=new Map();
  function adventure(legs,allowFocus){
    const card=el('article','','adventure'),log=legs[0].log,group=log.sailingTrip;
    const start=legs[0].points[0].ts,end=Math.max(...legs.map(l=>l.points.at(-1).ts));
    const total=legs.reduce((s,l)=>s+l.stats.distance,0);
    const head=el('div','','sidehead'),flags=el('span','','pennants');
    flags.setAttribute('aria-hidden','true');
    for(let i=0;i<3;i++)flags.append(el('i',''));
    head.append(el('span',group.name,'kicker'),flags);
    const range=date(start)===date(end)?formatDate.format(start):formatDate.formatRange(start,end);
    card.append(head,el('h2',log.boat?'Trip on '+log.boat:group.name),
      el('p',[range,log.boatModel,log.boatLength?log.boatLength+' m':''].filter(Boolean).join(' · '),'adventureMeta'));
    if(log.crew.length)card.append(roster(log.crew));
    if(!viewing||legs.some(l=>l.log?.crewMoment||l.log?.crewMood))card.append(moments(legs));
    const band=el('div','','legBand');
    band.setAttribute('aria-hidden','true');
    for(const l of legs){
      const piece=el('span','');
      piece.style.flexGrow=String(total?l.stats.distance:1);
      piece.style.background=routeColor(l.index);band.append(piece);
    }
    const details=el('details','','legs');
    const summary=el('summary','');
    summary.append(el('span',legs.length+' '+(legs.length===1?'leg':'legs')+' · Replay'),el('b',total.toFixed(2)+' NM'));
    details.append(summary,...legs.map(legButton));
    details.ontoggle=()=>{if(!details.open)focusRoute(-1)};
    card.append(band,details);
    if(!archive&&!viewing&&Planner.available()){
      const again=button('Plan another',()=>Planner.open(null,log));
      const edit=button('Edit trip',async()=>{
        const t=legs[0].trip;
        await replay(t);
        if(same(current,t))$('boatCrew').click();
      });
      acts.set(group.id,{gpx:()=>importInto({id:group.id,name:group.name,row:log}),edit:()=>edit.onclick(),copy:()=>Planner.open(null,log)});
      const actions=el('div','','actions');
      const share=button('Invite crew',()=>Together.manage(group.id));
      share.className='shareAdventure';
      const add=button('+ GPX leg',()=>importInto({id:group.id,name:group.name,row:log}));add.className='addLeg';edit.className='editAdventure';again.className='copyPlan';actions.append(share,add,edit,again);card.append(actions);
    }
    if(allowFocus){
      const zoom=button('Show on map',()=>{$('tripFilter').value=group.id;return loadOverview()});
      zoom.className='focusAdventure';card.append(zoom);
    }
    return card;
  }
  function render(target,rows,selected){
    const groups=new Map(),other=[];
    rows.forEach(({trip,points},index)=>{
      const log=Passage.logOf(trip),id=log?.sailingTrip?.id;
      const leg={trip,points,index,log,stats:Activity.segment(points,0,points.length-1)};
      if(!id){other.push(leg);return}
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push(leg);
    });
    for(const legs of groups.values()){
      legs.sort((a,b)=>a.points[0].ts-b.points[0].ts);
      target.append(adventure(legs,!selected&&(groups.size>1||other.length>0)));
    }
    if(other.length){
      const loose=el('details','','looseLegs');
      loose.open=!groups.size;
      loose.append(el('summary','Individual voyages · '+other.length),...other.map(legButton));
      target.append(loose);
    }
  }
  return {render,acts};
})();
