// Original illustrations for the four ways into the questionnaire.
export function director(mode){
  const ink='#302846',rose='#ff8d94',yellow='#ffcc56',paper='#fffdf4';
  const star=(x,y,r,c=yellow)=>'<path transform="translate('+x+' '+y+') scale('+r+')" fill="'+c+'" d="M0 -12Q1 -2 10 0Q1 2 0 12Q-1 2 -10 0Q-1 -2 0 -12Z"/>';
  function cat(x,y,k,angle,coat,face){
    const eyes={
      eyes:'<ellipse cx="-13" rx="3.2" ry="5"/><ellipse cx="13" rx="3.2" ry="5"/>',
      happy:'<path fill="none" d="M-19 2q5-10 10 0M9 2q5-10 10 0"/>',
      wink:'<path d="M-19 -2l9 3-9 3" fill="none"/><ellipse cx="13" rx="3.2" ry="5"/>',
      cool:'<path d="M-29 -6h24v6q0 10-12 10T-29 0ZM5 -6h24v6q0 10-12 10T5 0ZM-5 -2h10"/><path stroke="white" stroke-width="2" d="M-22-2l-4 5m9-5-5 7m37-7-4 5m9-5-5 7"/>'
    };
    return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${k})" fill="${coat}">
    <path d="M-26 27q-8 10-4 28h60q4-17-5-30Z"/>
    <path d="M-41 -10Q-44 -43-35 -41L-14 -28Q-1 -31 14 -28L35 -41Q44 -43 41 -11Q57 29 0 30Q-57 29 -41 -10Z"/>
    <path fill="${rose}" stroke="none" d="M-35 -20l1-13 11 8ZM35 -20l-1-13-11 8Z"/>
    <g fill="${ink}">${eyes[face]}<path fill="none" d="M-7 7q3 6 7 0 4 6 7 0"/></g>
    <g stroke="none" fill="${rose}"><ellipse cx="25" cy="11" rx="6" ry="3"/><ellipse cx="-25" cy="11" rx="6" ry="3"/></g>
    <path fill="none" stroke-width="2.4" d="M-38 3l-11-2m11 8-11 2M38 3l11-2M38 9l11 2"/></g>`;
  }
  const clapper=`<g transform="translate(52 102) rotate(-7)"><rect width="72" height="41" rx="6" fill="${ink}"/><path fill="white" d="M0 0h72v11H0z"/><path d="M8 0l6 11M26 0l6 11M44 0l6 11M62 0l6 11" stroke-width="7"/><g transform="rotate(-13)"><rect y="-11" width="72" height="11" rx="2" fill="white"/><path d="M8 0l6-10M26 0l6-10M44 0l6-10M62 0l6-10" stroke-width="7"/></g><path d="M29 16v19l17-10z" stroke="none" fill="${yellow}"/></g>`;
  const art={
    library:cat(74,68,1.05,-7,paper,'cool')+clapper+star(133,35,1.05)+star(18,95,.68,'white'),
    own:cat(91,68,1,9,yellow,'happy')+`<g transform="translate(20 48) rotate(-15 27 38)"><rect width="53" height="85" rx="9" fill="#8396f4"/><rect x="5" y="6" width="43" height="65" rx="6" fill="white"/><circle cx="26" cy="38" r="16" fill="#ff8783"/><path d="M22 30v16l12-8z" stroke="none" fill="white"/><path d="M22 78h9"/></g><ellipse cx="79" cy="103" rx="11" ry="10" fill="${yellow}"/><path d="M15 38l-8-6M33 30l-2-11"/>`+star(142,90,.8,'white'),
    ai:cat(85,77,.98,6,paper,'wink')+`<g transform="rotate(9 88 43)"><path fill="#8864d8" d="M53 40Q77 16 70 6Q111 9 117 41"/><ellipse cx="85" cy="42" rx="46" ry="8" fill="#b199ff"/>`+star(89,25,.7)+`</g><path d="M19 70l39 58" stroke-width="9"/><path d="M19 70l39 58" stroke="#a27afa"/><path d="M19 40l9 12 15-1-8 14 6 13-16-3-11 10-1-16-11-9 15-4Z" fill="${yellow}"/><ellipse cx="44" cy="107" rx="11" ry="10" fill="white"/>`+star(137,26,.74,'white')+star(137,114,.63),
    team:cat(101,53,.86,11,paper,'happy')+cat(51,79,.95,-10,yellow,'eyes')+`<g transform="translate(78 81) rotate(9)"><path d="M0 0h15l6 32H11Z" fill="#7f94ec"/><path fill="white" d="M0 0h18l37-15v47L18 16H0Z"/><path d="M0 0h18v16H0Z" fill="#ff908e"/><path d="M61-5l8-6m-7 17 10-1m-10 11 8 5"/></g><ellipse cx="81" cy="105" rx="11" ry="10" fill="${yellow}"/>`+star(33,21,.75,'white')
  };
  const holder=document.createElement('span');
  holder.className='drawing';
  holder.innerHTML=`<svg viewBox="0 0 158 146" aria-hidden="true" stroke="${ink}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"><ellipse cx="79" cy="129" rx="55" ry="8" fill="${ink}" opacity=".11" stroke="none"/>${art[mode]}</svg>`;
  return holder;
}
