// Private replies never go through the public room-post renderer.
window.sbSupport = (() => {
  const box = () => document.querySelector('#sb-request');
  const inbox = () => document.getElementById('sb-inbox');
  let epoch = 0;
  function reset() {
    epoch++;
    if (box()) { box().checked = false; box().disabled = true; }
    const badge = document.getElementById('sb-reply-soon');
    if (badge) badge.hidden = false;
    inbox()?.replaceChildren();
    document.querySelectorAll('.sb-personal').forEach(el => el.remove());
  }
  function node(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  async function setup(db) {
    reset();
    const current = epoch;
    if (!box() || !inbox()) return;
    const {data} = await db.rpc('sb_room_support',{action_name:'email_state_v1'});
    if (current !== epoch) return;
    const panel = box()?.closest('.sb-reply-preview');
    if (panel) panel.hidden = !data?.available || !!data.inbox;
    if (!data?.available) return;
    if (!data.inbox) {
      document.getElementById('sb-reply-soon').hidden = true;
      box().disabled = false;
      return;
    }
    const {data: items} = await db.rpc('sb_room_support',{action_name:'inbox'});
    if (current !== epoch || !Array.isArray(items)) return;
    const root = inbox();
    root.append(node('h3',root.dataset.title));
    for (const item of items) {
      const card = node('article','','post-card');
      card.append(node('small',new Date(item.date).toLocaleDateString()),node('p',item.body));
      root.append(card);
      if (item.reply) { card.append(node('p',item.reply)); continue; }
      const form = node('form','');
      const input = node('textarea','');
      input.required = true;
      input.maxLength = 5000;
      input.setAttribute('aria-label',root.dataset.send);
      const send = node('button',root.dataset.send,'button button-gold');
      const result = node('p','');
      result.setAttribute('role','status');
      form.append(input,send,result);
      card.append(form);
      form.addEventListener('submit',async event => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text || current !== epoch || send.disabled) return;
        send.disabled = true;
        const {data: ok,error} = await db.rpc('sb_room_support',{action_name:'answer',post_key:item.id,message_text:text});
        if (current !== epoch) return;
        if (error || !ok) { send.disabled = false; result.textContent = root.dataset.error; return; }
        form.replaceWith(node('p',text));
      });
    }
  }
  async function replies(db, room, user, posts, list) {
    const current = epoch;
    const cards = Array.from(list.querySelectorAll('article.post-card'));
    if (!user || !posts.some(p => p.user_id === user.id)) return;
    const {data} = await db.rpc('sb_room_support',{action_name:'mine',room_key:room});
    if (current !== epoch || !data) return;
    posts.forEach((p,i) => {
      if (!cards[i]?.isConnected || p.user_id !== user.id || !Object.hasOwn(data,p.id)) return;
      const panel = node('div','','sb-personal');
      panel.append(node('strong',data[p.id] ? inbox().dataset.reply : inbox().dataset.pending));
      if (data[p.id]) panel.append(node('p',data[p.id]));
      panel.append(node('small',inbox().dataset.private));
      cards[i].append(panel);
    });
  }
  return {setup,reset,replies};
})();