  /* [Porównaj AI] trzecia ikonka w okienku „Skąd wziąć zdjęcia?”: „Wybrane z Porównaj AI” — pełne pliki wybranych
     wyników, bajt w bajt (bez ponownego AI i bez przerabiania). Pokazuje się tylko wtedy, gdy coś już wybrano. */
  var IK_WYB='<svg viewBox="0 0 48 48" fill="none" stroke="#1C201B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="9" width="17" height="25" rx="2" fill="#E3A23E" fill-opacity=".35"/><rect x="26" y="9" width="17" height="25" rx="2" fill="#fff"/><path d="M24 5v34"/><circle cx="24" cy="21.5" r="5" fill="#fff"/><path d="M21.5 21.5h5M22.6 20l-1.4 1.5 1.4 1.5M25.4 20l1.4 1.5-1.4 1.5"/><path d="M9 43h30"/><circle cx="36" cy="43" r="3" fill="#C1401F" stroke="none"/></svg>';
  function porWyb(o){
    if(o.app==='porownaj'||typeof POR==='undefined'||!POR)return;
    POR.wybrane().then(function(l){
      if(!l.length||o.zamkniete)return;
      o.porL=l;var b=o.q('[data-co="wyb"]');if(!b)return;
      b.hidden=false;o.q('.dwa').classList.add('trzy');
      b.addEventListener('click',function(){porWybLista(o);});
    }).catch(function(){});
  }
  function porWybLista(o){
    var box=o.q('.wybl'),grid=o.q('.wybs'),ok=o.q('.wybok'),zazn={};
    o.q('.dwa').hidden=true;var bl=o.q('.blok');if(bl)bl.hidden=true;box.hidden=false;o.q('#zt').textContent='Wybrane z Porównaj AI';
    o.porU=o.porU||[];grid.innerHTML='';
    o.porL.forEach(function(k){
      var u=URL.createObjectURL(k.blob);o.porU.push(u);
      var b=o.doc.createElement('button');b.type='button';b.className='wybk';b.setAttribute('aria-pressed','false');
      b.innerHTML='<span class="wth" style="background-image:url('+u+')"></span><span>'+esc(k.zdjecie||k.nazwa)+'<br><small>'+esc((k.format?k.format+' · ':'')+(POR.DOST[k.provider]||k.provider)+' · '+k.w+'×'+k.h)+'</small></span>';
      b.addEventListener('click',function(){
        if(o.jedno){Object.keys(zazn).forEach(function(i){delete zazn[i];});Array.prototype.forEach.call(grid.children,function(x){x.setAttribute('aria-pressed','false');});}
        var on=!zazn[k.id];if(on)zazn[k.id]=k;else delete zazn[k.id];b.setAttribute('aria-pressed',String(on));
        var n=Object.keys(zazn).length;ok.disabled=!n;ok.textContent=n?'Dodaj ('+n+')':'Dodaj';
      });
      grid.appendChild(b);
    });
    ok.onclick=function(){
      var W=o.W,pliki=[];
      Object.keys(zazn).forEach(function(id){var k=zazn[id];try{pliki.push(new W.File([k.blob],k.nazwa,{type:k.mime||k.blob.type,lastModified:k.at}));}catch(e){}});
      if(!pliki.length)return;
      var dt=null,inp=zywe(o.inp);
      try{dt=new W.DataTransfer();pliki.forEach(function(f){dt.items.add(f);});inp.files=dt.files;}catch(e){dt=null;}
      if(!dt||!inp.files||inp.files.length!==pliki.length){blad(o,'Ta przeglądarka nie pozwala przekazać plików do aplikacji.',true);return;}
      zamknij(o);
      try{inp.dispatchEvent(new W.Event('input',{bubbles:true}));}catch(e){}
      try{inp.dispatchEvent(new W.Event('change',{bubbles:true}));}catch(e){}
      toast('Dodano '+zdjec(pliki.length)+' z Porównaj AI — pełne pliki, bez ponownego AI.');snd('done');
    };
    o.q('.wybwr').onclick=function(){box.hidden=true;o.q('.dwa').hidden=false;o.q('#zt').textContent=o.jedno?'Skąd wziąć zdjęcie?':'Skąd wziąć zdjęcia?';};
  }
