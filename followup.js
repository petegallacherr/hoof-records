/* Follow-up workflow. Tasks live inside their animal record, so undo, backup and restore include them. */
window.HoofFollowup = (() => {
  const actions = ['Contact farmer','Revisit animal','Contact vet','Veterinary visit','Veterinary assessment'];
  const owners = ['Technician','Veterinarian'];
  const $ = id => document.getElementById(id);
  const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const plusDays = n => { const d = new Date(); d.setDate(d.getDate()+n); return localDate(d); };
  const vetAction = a => ['Contact vet','Veterinary visit','Veterinary assessment'].includes(a);
  const defaultAction = outcomes => outcomes.includes('Claw Amp Candidate') ? 'Veterinary assessment' : outcomes.includes('Arrange Vet Visit') ? 'Veterinary visit' : outcomes.includes('Revisit') ? 'Revisit animal' : 'Contact farmer';
  let previousOutcomes = '', scope = 'all', returnScreen = 'startScreen';
  const node = (tag, text, cls) => { const e = document.createElement(tag); if(text != null)e.textContent=text; if(cls)e.className=cls; return e; };
  const button = (label, fn, cls='secondary-button') => { const b=node('button',label,cls); b.type='button'; b.addEventListener('click',fn); return b; };
  const validDate = d => typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d+'T12:00:00')) && localDate(new Date(d+'T12:00:00'))===d;
  function resetForm() { previousOutcomes=''; $('fuEnabled').checked=false; $('fuDate').value=''; $('fuNote').value=''; $('fuAction').value=actions[0]; $('fuOwner').value=owners[0]; $('fuForm').classList.add('hidden'); $('fuFields').classList.add('hidden'); }
  function onOutcomes(outcomes) {
    const key=outcomes.slice().sort().join('|');
    if(key===previousOutcomes) return;
    previousOutcomes=key;
    if(!key){ resetForm(); return; }
    const a=defaultAction(outcomes);
    $('fuForm').classList.remove('hidden');
    $('fuEnabled').checked=outcomes.some(o=>['Revisit','Arrange Vet Visit','Claw Amp Candidate'].includes(o));
    $('fuAction').value=a; $('fuOwner').value=vetAction(a)?owners[1]:owners[0];
    $('fuFields').classList.toggle('hidden',!$('fuEnabled').checked);
  }
  function capture() {
    if(!$('fuEnabled').checked || $('fuForm').classList.contains('hidden')) return null;
    return {action:$('fuAction').value,owner:$('fuOwner').value,due:validDate($('fuDate').value)?$('fuDate').value:'',note:$('fuNote').value.trim(),status:'pending',createdAt:new Date().toISOString(),notifiedAt:'',completedAt:''};
  }
  function taskState(t) { if(t.status==='complete')return 'Completed'; if(!validDate(t.due))return 'Needs scheduling'; const today=localDate(); return t.due<today?'Overdue':t.due===today?'Due today':'Upcoming'; }
  function recordsInScope(){return allRecords().filter(r=>scope==='all'||r.sessionId===scope);}
  function tasks(){return recordsInScope().filter(r=>r.followup && actions.includes(r.followup.action));}
  function updateCount(){const rs=allRecords().filter(r=>r.followup&&r.followup.status!=='complete'); const due=rs.filter(r=>['Overdue','Due today'].includes(taskState(r.followup))).length; $('followupStartBtn').textContent=`Follow-up Manager${rs.length?' ('+rs.length+')':''}`; $('fuStartHint').textContent=due?`${due} follow-up${due===1?'':'s'} due today or overdue.`:rs.length?`${rs.length} open follow-up${rs.length===1?'':'s'}.`:'Review outstanding follow-ups and veterinary handovers.';}
  function persist(id,change){ const rs=allRecords(); const r=rs.find(x=>x.id===id); if(!r)return false; try { r.followup=change(r.followup); saveJSON(KEYS.records,rs); updateCount(); return true; } catch(e){alert('Follow-up could not be saved. Please check device storage.');return false;} }
  function select(values,selected){const s=node('select'); for(const v of values){const o=node('option',v);o.value=v;s.append(o);}s.value=selected;return s;}
  function field(label,input){const l=node('label',label,'fu-field'); l.append(input);return l;}
  function detail(r){return `Score ${r.severity||'–'} · ${footText(r)||'–'} · ${hoofDetailsText(r)||r.lesion||'–'}`;}
  function editCard(r,card){ const t=r.followup; const form=node('div',null,'fu-edit'); const a=select(actions,t.action), o=select(owners,t.owner), d=node('input'), n=node('textarea');d.type='date';d.value=t.due||'';n.rows=2;n.maxLength=500;n.value=t.note||''; a.addEventListener('change',()=>{o.value=vetAction(a.value)?owners[1]:owners[0];});form.append(field('Action',a),field('Responsible person',o),field('Due date (optional)',d),field('Instructions',n));const row=node('div',null,'fu-buttons');row.append(button('Save changes',()=>{if(persist(r.id,old=>({...old,action:a.value,owner:o.value,due:validDate(d.value)?d.value:'',note:n.value.trim()})))render();},'primary-xl'),button('Cancel',render));form.append(row);card.append(form);}
  function render(){
    const rs=tasks(); const open=rs.filter(r=>r.followup.status!=='complete'); const root=$('fuList');root.replaceChildren();
    $('fuScopeText').textContent=scope==='all'?'All saved sessions':'This session';
    for(const [id,cat] of [['fuOverdue','Overdue'],['fuToday','Due today'],['fuUpcoming','Upcoming'],['fuUnscheduled','Needs scheduling']]) $(id).textContent=open.filter(r=>taskState(r.followup)===cat).length;
    const show=$('fuFilter').value; const visible=rs.filter(r=>show==='all'||(show==='open'&&r.followup.status!=='complete')||(show==='complete'&&r.followup.status==='complete')||(show==='due'&&['Overdue','Due today'].includes(taskState(r.followup))));
    $('fuAllBtn').disabled=scope==='all'; $('fuCurrentBtn').disabled=!state.activeSession||scope===state.activeSession.id;
    if(!visible.length)root.append(node('p','No follow-ups in this view.','fu-empty'));
    const groups=new Map();for(const r of visible){const k=String(r.farm||'Unknown farm');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
    for(const [farm,group] of [...groups].sort((a,b)=>a[0].localeCompare(b[0]))){
      const section=node('section',null,'fu-farm');section.append(node('h3',farm));
      const pending=group.filter(r=>r.followup.status!=='complete');const vet=pending.filter(r=>vetAction(r.followup.action)||r.followup.owner==='Veterinarian');const dated=pending.filter(r=>validDate(r.followup.due));const tools=node('div',null,'fu-buttons');
      if(vet.length)tools.append(button('Vet handover ('+vet.length+')',()=>handover(farm,vet)));
      if(dated.length)tools.append(button('Calendar reminders ('+dated.length+')',()=>calendar(farm,dated)));
      section.append(tools);
      group.sort((a,b)=>(a.followup.status==='complete')-(b.followup.status==='complete')||(a.followup.due||'9999').localeCompare(b.followup.due||'9999'));
      for(const r of group){const t=r.followup, card=node('article',null,'fu-card'), top=node('div',null,'fu-card-top');top.append(node('h4',`Animal ${r.cow}`),node('span',taskState(t),'fu-status '+({'Overdue':'fu-late','Due today':'fu-today','Completed':'fu-done'}[taskState(t)]||'')));card.append(top,node('p',[r.mob,r.date].filter(Boolean).join(' · '),'fu-meta'),node('p',detail(r),'fu-detail'),node('strong',t.action),node('p',`${t.owner} · ${t.due||'Date not set'}`,'fu-meta'));if(t.note)card.append(node('p',t.note));if(t.notifiedAt)card.append(node('p','Vet notified · '+localDate(new Date(t.notifiedAt)),'fu-meta'));
        const row=node('div',null,'fu-buttons');row.append(button('Edit / schedule',()=>{if(!card.querySelector('.fu-edit'))editCard(r,card);}));
        if(photoCount(r))row.append(button('Photos / Share with Vet',()=>openPhotoModal(r.id)));
        if(t.status!=='complete'){
          if((vetAction(t.action)||t.owner==='Veterinarian')&&!t.notifiedAt)row.append(button('Mark vet notified',()=>{if(confirm('Confirm the vet has actually been notified?')){persist(r.id,x=>({...x,notifiedAt:new Date().toISOString()}));render();}}));
          row.append(button('Mark complete',()=>{if(confirm('Mark this follow-up as completed?')){persist(r.id,x=>({...x,status:'complete',completedAt:new Date().toISOString()}));render();}},'primary-xl'));
        }else row.append(button('Reopen',()=>{persist(r.id,x=>({...x,status:'pending',completedAt:''}));render();}));
        card.append(row);section.append(card);
      }root.append(section);
    }
    updateCount();
  }
  function handover(farm,rs){
    const body=['Hi,','','Please review the following animals for veterinary follow-up.','Farm: '+farm,'',...rs.flatMap(r=>[`Animal ${r.cow} · Mob: ${r.mob||'–'} · Recorded: ${r.date||'–'}`,detail(r),`Outcome: ${outcomeText(r)||'–'}`,`Action: ${r.followup.action} · Requested date: ${r.followup.due||'To be arranged'}`,`Instructions: ${r.followup.note||'–'}`,`Record notes: ${r.notes||'–'}`,photoCount(r)?'Photos available separately via Share with Vet.':'','']), 'Please confirm receipt and advise on follow-up.','Thanks'].join('\n');
    $('fuEmailText').value=body;$('fuEmailTitle').textContent='Veterinary follow-up — '+farm; $('fuEmailDialog').showModal();
  }
  const esc = s=>String(s??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
  function fold(s){const parts=[];let line='', bytes=0;for(const c of s){const size=new TextEncoder().encode(c).length;if(bytes+size>75){parts.push(line);line=' ';bytes=1;}line+=c;bytes+=size;}parts.push(line);return parts.join('\r\n');}
  function calendar(farm,rs){if(!confirm('Export calendar reminders for this farm? The calendar file contains farm and animal IDs. Import into your approved work calendar and check alerts. No events are sent automatically.'))return;const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Hoof Records//Follow-up//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
    // One event per farm/date; stable record-derived UID. Calendar imports may duplicate; users review before importing again.
    const groups=new Map();for(const r of rs){const k=r.followup.due;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
    for(const [date,group] of groups){const d=date.replace(/-/g,'');const uid=group.map(r=>r.id).sort()[0]+'-'+d+'@hoof-records';lines.push('BEGIN:VEVENT','UID:'+esc(uid),'DTSTAMP:'+stamp,'DTSTART:'+d+'T090000','DTEND:'+d+'T091500','SUMMARY:'+esc('Hoof follow-up — '+farm),'DESCRIPTION:'+esc(group.map(r=>`${r.cow} (${r.mob||'no mob'}): ${r.followup.action} — ${r.followup.owner}`).join('\n')),'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Hoof Records follow-up','END:VALARM','END:VEVENT');}
    lines.push('END:VCALENDAR');downloadBlob(new Blob([lines.map(fold).join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'}),'hoof-followups-'+localDate()+'.ics');}
  function open(which,back){scope=which;returnScreen=back; $('fuFilter').value='open';showScreen('followupScreen');window.scrollTo(0,0);}
  function init(){resetForm();$('fuEnabled').addEventListener('change',()=>{$('fuFields').classList.toggle('hidden',!$('fuEnabled').checked);});$('fuAction').addEventListener('change',()=>{$('fuOwner').value=vetAction($('fuAction').value)?owners[1]:owners[0];});document.querySelectorAll('[data-fu-days]').forEach(b=>b.addEventListener('click',()=>{$('fuDate').value=plusDays(Number(b.dataset.fuDays));}));$('followupStartBtn').addEventListener('click',()=>open('all','startScreen'));$('followupSessionBtn').addEventListener('click',()=>open(state.activeSession?.id||'all','summaryScreen'));$('fuBackBtn').addEventListener('click',()=>{showScreen(returnScreen);window.scrollTo(0,0);});$('fuAllBtn').addEventListener('click',()=>{scope='all';render();});$('fuCurrentBtn').addEventListener('click',()=>{if(state.activeSession){scope=state.activeSession.id;render();}});$('fuFilter').addEventListener('change',render);$('fuEmailClose').addEventListener('click',()=>$('fuEmailDialog').close());$('fuEmailOpen').addEventListener('click',()=>{const subject=$('fuEmailTitle').textContent,body=$('fuEmailText').value; if(encodeURIComponent(body).length>6500){downloadBlob(new Blob([body],{type:'text/plain;charset=utf-8'}),'vet-followup.txt');openOutlookEmail(subject,'Please attach the downloaded vet-followup.txt or paste its contents.');}else openOutlookEmail(subject,body);});$('fuEmailDownload').addEventListener('click',()=>downloadBlob(new Blob([$('fuEmailText').value],{type:'text/plain;charset=utf-8'}),'vet-followup.txt'));document.addEventListener('hoof-screen-change',()=>{if($('followupScreen').classList.contains('active'))render();if($('startScreen').classList.contains('active'))updateCount();});document.addEventListener('visibilitychange',()=>{if(!document.hidden){if($('followupScreen').classList.contains('active'))render();else if($('startScreen').classList.contains('active'))updateCount();}});updateCount();}
  return {init,onOutcomes,resetForm,capture};
})();
