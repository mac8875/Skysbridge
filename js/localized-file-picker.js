/* Localize the visible upload control without replacing its native file input. */
(() => {
  'use strict';
  const labels = {
    de: {choose:'Datei auswählen',empty:'Keine Datei ausgewählt',multiple:n=>n+' Dateien ausgewählt'},
    en: {choose:'Choose file',empty:'No file chosen',multiple:n=>n+' files selected'},
    es: {choose:'Seleccionar archivo',empty:'Ningún archivo seleccionado',multiple:n=>n+' archivos seleccionados'},
    fr: {choose:'Choisir un fichier',empty:'Aucun fichier choisi',multiple:n=>n+' fichiers sélectionnés'},
    pt: {choose:'Escolher arquivo',empty:'Nenhum arquivo escolhido',multiple:n=>n+' arquivos selecionados'}
  };
  const selector = 'input[type="file"]:not(.memory-photo-input)';
  const initialized = new WeakSet();
  function words() {
    return labels[(document.documentElement.lang || 'en').toLowerCase().split('-')[0]] || labels.en;
  }
  function enhance(input) {
    if (initialized.has(input) || !input.parentNode) return;
    initialized.add(input);
    const wrap = document.createElement('span');
    wrap.className = 'sb-file-picker';
    const action = document.createElement('span');
    action.className = 'sb-file-picker-action';
    action.setAttribute('aria-hidden','true');
    const status = document.createElement('span');
    status.className = 'sb-file-picker-status';
    status.setAttribute('aria-live','polite');
    input.parentNode.insertBefore(wrap,input);
    wrap.append(input,action,status);
    function render() {
      const t=words();
      const count=input.files?.length || 0;
      action.textContent=t.choose;
      status.textContent=count===1?input.files[0].name:count>1?t.multiple(count):t.empty;
      status.title=status.textContent;
    }
    input.addEventListener('change',render);
    input.form?.addEventListener('reset',()=>queueMicrotask(render));
    render();
  }
  function scan(root) {
    if (root.nodeType!==1 && root.nodeType!==9) return;
    if (root.matches?.(selector)) enhance(root);
    root.querySelectorAll(selector).forEach(enhance);
  }
  function start() {
    scan(document);
    new MutationObserver(records=>{
      for(const record of records) {
        for(const node of record.addedNodes) scan(node);
      }
    }).observe(document.body,{childList:true,subtree:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
