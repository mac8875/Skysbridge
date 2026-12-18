(() => {
  const names = {de:'Deutsch',en:'English',es:'Español',fr:'Français',pt:'Português'};
  const labels = {
    de:['Sprache für meine E-Mails','Speichern','Gespeichert','Speichern fehlgeschlagen. Bitte erneut versuchen.'],
    en:['My email language','Save','Saved','Could not save. Please try again.'],
    es:['Idioma de mis correos','Guardar','Guardado','No se pudo guardar. Inténtalo de nuevo.'],
    fr:['Langue de mes e-mails','Enregistrer','Enregistré','Échec de l’enregistrement. Veuillez réessayer.'],
    pt:['Idioma dos meus e-mails','Guardar','Guardado','Não foi possível guardar. Tente novamente.']
  };
  const page = document.documentElement.lang.slice(0,2).toLowerCase();
  const lang = Object.hasOwn(names,page) ? page : 'en';
  const copy = labels[lang];
  function selector(initial){
    const select=document.createElement('select');
    select.setAttribute('aria-label',copy[0]);
    for(const [key,value] of Object.entries(names)) select.add(new Option(value,key));
    select.value=Object.hasOwn(names,initial)?initial:lang;
    select.style.cssText='padding:9px 14px;border:1px solid #b39a69;border-radius:12px;background:#091a2c;color:#f5f0e6;font-size:16px';
    return select;
  }
  let visited=false;
  let activeForm=null, activeSelect=null, activeRefresh=null;
  function showLanguageDialog(form,select){
    if(form.closest('dialog'))return;
        const dialog=document.createElement('dialog');
        dialog.style.cssText='width:min(90vw,420px);box-sizing:border-box;padding:24px;border:1px solid #e8cc91;border-radius:16px;background:#071522;color:#e8cc91;font:600 20px Cormorant Garamond,Georgia,serif';
        const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Close');close.style.cssText='display:block;margin:0 0 12px auto;background:none;color:#e8cc91;border:1px solid #e8cc91;border-radius:50%;width:36px;height:36px;cursor:pointer';
        const placeholder=document.createComment('email language settings');form.before(placeholder);dialog.append(close,form);document.body.append(dialog);
        close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{placeholder.replaceWith(form);dialog.remove()},{once:true});
        dialog.showModal();select.focus({preventScroll:true});

  }
  window.SBMailLanguage={
    open(requested){if(!activeForm?.isConnected)return false; if(Object.hasOwn(names,requested)){activeSelect.value=requested;activeRefresh()} showLanguageDialog(activeForm,activeSelect);return true},
    signup(field){
      const label=document.createElement('label');
      label.textContent=copy[0];
      const select=selector(lang);
      label.append(select);
      field.after(label);
      const sync=()=>{label.hidden=field.hidden;select.disabled=field.hidden};
      new MutationObserver(sync).observe(field,{attributes:true,attributeFilter:['hidden']});
      sync();
      return select;
    },
    render(db,user){
      const parent=document.querySelector('#memberPanel');
      if(!parent) return;
      const old=parent.querySelector('#emailLanguage');
      if(!user || user.is_anonymous){old?.remove();activeForm=null;visited=false;return}
      if(old?.dataset.account===user.id) return;
      old?.remove();
      const form=document.createElement('form');
      form.id='emailLanguage';
      form.dataset.account=user.id;
      form.style.cssText='display:flex;align-items:center;gap:12px;flex-wrap:wrap;grid-column:1/-1;margin:14px 0;scroll-margin-top:125px';
      const label=document.createElement('label');
      label.htmlFor='mailLanguageChoice';
      label.textContent=copy[0];
      const requested=new URLSearchParams(location.search).get('mailLanguage');
      const fromLink=Object.hasOwn(names,requested);
      const select=selector(fromLink && !visited ? requested : user.user_metadata?.email_language);
      select.id=label.htmlFor;
      const save=document.createElement('button');
      save.type='submit';save.className='button button-outline';save.textContent=copy[1];
      const status=document.createElement('span');
      status.setAttribute('role','status');
      let saved=user.user_metadata?.email_language;
      let timer;
      function refresh(){
        clearTimeout(timer);
        status.textContent='';
        save.hidden=select.value===saved;
      }
      select.onchange=refresh;
      refresh();
      if(!fromLink && !Object.hasOwn(names,saved)) save.hidden=true;
      form.append(label,select,save,status);
      parent.firstElementChild.after(form);activeForm=form;activeSelect=select;activeRefresh=refresh;
      form.onsubmit=async e=>{
        e.preventDefault();
        if(save.disabled || !Object.hasOwn(names,select.value))return;
        save.disabled=select.disabled=true;
        status.textContent='…';
        try{
          const session=await db.auth.getSession();
          if(!form.isConnected || session.data.session?.user.id!==user.id) throw Error();
          const {data,error}=await db.auth.updateUser({data:{email_language:select.value}});
          if(error || data.user?.user_metadata?.email_language!==select.value) throw Error();
          saved=select.value;
          refresh();
          status.textContent=copy[2]+' ✓';
          timer=setTimeout(()=>status.textContent='',2400);
        } catch {status.textContent=copy[3]}
        finally {save.disabled=select.disabled=false}
      };
      if(fromLink && !visited){
        visited=true;
        showLanguageDialog(form,select);
      }
    }
  };
})();
