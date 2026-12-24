'use strict';
// One set of line icons on a 24-unit grid. They take the colour of the text around them; words beside them carry the meaning.
const Icon=(()=>{
  const PATHS={
    close:'M6 6l12 12M18 6L6 18',play:'!M8 5.2v13.6L19 12z',pause:'M9 5.5v13M15 5.5v13',check:'M5 12.5l4.5 4.5L19 7.5',
    up:'M12 19V5M6 11l6-6 6 6',down:'M12 5v14M6 13l6 6 6-6',move:'M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4',
    refresh:'M20 11a8 8 0 1 0-2.4 6.7M20 5v6h-6',out:'M9 6h9v9M18 6L6 18',full:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    person:'M12 4.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2M5 20c.8-3.8 3.6-5.6 7-5.6s6.2 1.8 7 5.6',
    chat:'M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-7l-4.5 4v-4H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5',
    sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5',
    moon:'M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7',pin:'M12 21s6.5-6 6.5-11a6.5 6.5 0 1 0-13 0c0 5 6.5 11 6.5 11M12 7.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6',
    camera:'M4 8h3.5l1.5-2.5h6L16.5 8H20a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7',
    boat:'M3 17h18l-2.5 3.5h-13zM11 3v11H4.5zM13.5 6l5 8h-5z',heart:'M12 20S3.5 14.8 3.5 9A4.6 4.6 0 0 1 12 6.6 4.6 4.6 0 0 1 20.5 9c0 5.8-8.5 11-8.5 11',
    laugh:'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M8.5 9v1M15.5 9v1M7.5 13.5h9a4.5 4.5 0 0 1-9 0',
    whale:'M3 11c0 5 3.5 8 8.5 8 5.5 0 8-3.5 8-9M19.5 10c-2 0-3.3-1.2-3.5-3.2 2 0 3 .8 3.5 1.8.5-1 1.5-1.8 3-1.8 0 2-1 3.2-3 3.2M3 11h7c2 0 3.5 1.5 6 1.5M7 14v.6M7 8V6M7 6L5 4.5M7 6l2-1.5',
    layers:'M12 4l8.5 4.5L12 13 3.5 8.5zM4 12.5l8 4.2 8-4.2M4 16.3l8 4.2 8-4.2',dots:'!M4.500 12a1.600 1.600 0 1 0 3.200 0a1.600 1.600 0 1 0-3.200 0M10.400 12a1.600 1.600 0 1 0 3.200 0a1.600 1.600 0 1 0-3.200 0M16.300 12a1.600 1.600 0 1 0 3.200 0a1.600 1.600 0 1 0-3.200 0',
    plus:'M12 5v14M5 12h14',back:'M14.5 5.5L8 12l6.5 6.5',next:'M9.5 5.5L16 12l-6.500 6.500',edit:'M4.500 19.500l1-4.200L16.300 4.500l3.200 3.200L8.700 18.500zM14 6.800l3.200 3.200',share:'M12 15V4M8 7.500L12 3.500l4 4M5 12v7.500h14V12',copy:'M9 9h11v11H9zM15 9V4H4v11h5',lock:'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',route:'M6 6.500a2 2 0 1 0 0 .01M18 17.500a2 2 0 1 0 0 .01M8 7h7a3.500 3.500 0 0 1 0 7H9a3.500 3.500 0 0 0 0 4h7',
    bravo:'M7 10.5l4-7a2 2 0 0 1 2 2V9h5a1.8 1.8 0 0 1 1.8 2.1l-1.2 7A2 2 0 0 1 16.6 20H7M3.5 10.5H7V20H3.5z'
  };
  function of(name){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path'),d=PATHS[name];
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','icon');svg.setAttribute('aria-hidden','true');
    if(d[0]==='!')path.setAttribute('fill','currentColor');
    path.setAttribute('d',d.replace('!',''));svg.append(path);return svg;
  }
  // An icon with its words, or alone on a control that has its own label.
  function on(node,name,text=''){node.replaceChildren(of(name),...(text?[text]:[]));node.classList.toggle('iconOnly',!text);return node}
  function mount(root=document){for(const n of root.querySelectorAll('[data-icon]'))on(n,n.dataset.icon,n.textContent.trim())}
  return {of,on,mount,names:Object.keys(PATHS)};
})();
if(typeof module!=='undefined')module.exports=Icon;
