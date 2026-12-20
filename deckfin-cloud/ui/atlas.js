'use strict';
const Atlas=(()=>{
  const activity=typeof module==='undefined'?Activity:require('./activity.js');
  const sameFixes=(a,b)=>a.length===b.length&&a.every((p,i)=>p.ts===b[i].ts&&p.lat===b[i].lat&&p.lon===b[i].lon);
  function speedRuns(points,breaks){
    const runs=[];
    for(let i=1;i<points.length;i++){
      if(breaks.has(i))continue;
      const band=activity.speedBand(points[i].sog),last=runs.at(-1);
      if(last&&last[1]===i-1&&last[2]===band)last[1]=i;
      else runs.push([i-1,i,band]);
    }
    return runs;
  }
  function routes(rows){
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,origin;
    const lines=rows.map(({points})=>{
      const paths=[];
      let lon=origin??points[0]?.lon;
      origin??=lon;
      points.forEach((p,i)=>{
        lon+=activity.wrap(p.lon-lon);
        const x=(lon+180)/360,y=(1-Math.asinh(Math.tan(p.lat*Math.PI/180))/Math.PI)/2;
        left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
        if(!i||p.ts-points[i-1].ts>300000)paths.push([]);
        paths.at(-1).push([x,y]);
      });
      return paths;
    });
    return Number.isFinite(left)?{left,right,top,bottom,lines}:null;
  }
  return {routes,speedRuns,sameFixes};
})();
if(typeof module!=='undefined')module.exports=Atlas;
