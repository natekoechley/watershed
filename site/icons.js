const symbols={
 mute:'M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
 sliders:'M3 6h8m4 0h6M3 12h3m4 0h11M3 18h11m4 0h3M15 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M10 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 camera:'M4 6h3l2-3h6l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 info:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M12 16v-5m0-3V7.8',
 image:'M21 11v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h7M3 17l5-5 5 5 4-4 4 4M11 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M19 2v6m-3-3h6',
 up:'M6 15l6-6 6 6',
 hand:'M8 13V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v7a7 7 0 0 1-7 7H12a7 7 0 0 1-5-2l-5-6a1.8 1.8 0 0 1 2.5-2.5L8 14z',
 rain:'M12 2C10 5 4.5 10.8 4.5 14.5a7.5 7.5 0 0 0 15 0C19.5 10.8 14 5 12 2ZM8.5 14a3.6 3.6 0 0 0 3 3.7',
 dam:'M3 5h18v14H3ZM3 10h18M3 15h18M12 5v5m0 5v4M7 10v5m10-5v5',
 dig:'M14 5l3-3 5 5-3 3a5 5 0 0 1-5-5Zm1.3 3.7L10 14m-3-3 6 6-3.3 3.3q-2.2 2-7.5 1.4-.3-5.3 1.5-7.4Z',
 drain:'M3 7q2.25-3 4.5 0T12 7t4.5 0T21 7M3 12q2.25-3 4.5 0T12 12t4.5 0T21 12M12 16v6m-4-4 4 4 4-4',
 undo:'M9 4 3 10l6 6M3 10h11c5 0 7 3 7 9',
 reset:'M3 4v7h7M3.3 11a9 9 0 1 1 2.1 7',
 x:'M5 5l14 14m0-14L5 19',pause:'M8 5v14m8-14v14',play:'M6 4v16l14-8z'
}
export function icon(el,key,title){
  el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+symbols[key]+'"/></svg>'
  if(title){el.title=title;el.setAttribute('aria-label',title)}
}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon))
