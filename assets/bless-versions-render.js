(() => {
'use strict';
const byId=id=>document.getElementById(id);
const records=JSON.parse(byId('progress-data').textContent);
const fields=['q','cat','entity','individual','klass','race','version','stage'].map(byId);
const [q,cat,entity,individual,klass,race,version,stage]=fields;
const out=byId('results'),counter=byId('count'),more=byId('more');
const storageNote=byId('storage-note');
let limit=60, releases=[];
const releaseById=new Map();
const categoryOrder=["Монстры и боссы", "Квесты и сюжет", "Классы и умения", "Параметры и формулы", "Инвентарь и предметы", "PvP и арена", "Мир и локации", "Экономика и общение", "Питомцы и транспорт", "Клиент, сеть и вход", "Расы и создание персонажа", "Прочие задачи"];
function node(tag,cls,text){
  const element=document.createElement(tag);
  if(cls) element.className=cls;
  if(text!==undefined) element.textContent=text;
  return element;
}
function options(control,values){
  for(const name of [...new Set(values)].filter(Boolean).sort((a,b)=>a.localeCompare(b,'ru'))){
    const option=node('option','',name);
    option.value=name;
    control.append(option);
  }
}
options(cat,categoryOrder);
options(klass,records.flatMap(r=>r.classes||[]));
options(race,records.flatMap(r=>r.races||[]));
const exclusions=new Map(fields.filter(f=>f.tagName==='SELECT').map(f=>[f.id,new Set()]));

const filterWidgets=[];

function refreshFilterWidgets(){for(const w of filterWidgets)w.refresh()}

for(const select of fields.filter(f=>f.tagName==='SELECT')){

  const wrap=document.createElement('div');wrap.className='filter-dropdown';

  const trigger=document.createElement('button');trigger.type='button';trigger.className='filter-trigger';trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');

  const menu=document.createElement('div');menu.className='filter-menu';menu.setAttribute('role','listbox');menu.hidden=true;

  select.insertAdjacentElement('afterend',wrap);wrap.append(trigger,menu);select.style.display='none';

  function refresh(){const excluded=exclusions.get(select.id);const active=select.selectedOptions[0]?.textContent||'Все';trigger.textContent=active+(excluded.size?' · исключено: '+excluded.size:'');trigger.title=excluded.size?'Исключено: '+Array.from(excluded).map(v=>Array.from(select.options).find(o=>o.value===v)?.textContent||v).join(', '):active;menu.replaceChildren();

    for(const option of select.options){const button=document.createElement('button');button.type='button';button.className='filter-option';button.textContent=option.textContent;button.setAttribute('role','option');button.setAttribute('aria-selected',String(option.value===select.value));if(option.value===select.value)button.classList.add('is-selected');if(excluded.has(option.value))button.classList.add('is-excluded');

      button.addEventListener('click',()=>{if(option.value)excluded.delete(option.value);select.value=option.value;menu.hidden=true;trigger.setAttribute('aria-expanded','false');refresh();select.dispatchEvent(new Event('change'));});

      button.addEventListener('contextmenu',event=>{event.preventDefault();if(!option.value){excluded.clear()}else if(excluded.has(option.value)){excluded.delete(option.value)}else{excluded.add(option.value);if(select.value===option.value)select.value=''}refresh();select.dispatchEvent(new Event('change'));});menu.appendChild(button)}

  }

  trigger.addEventListener('click',()=>{const open=menu.hidden;for(const w of filterWidgets){w.menu.hidden=true;w.trigger.setAttribute('aria-expanded','false')}menu.hidden=!open;trigger.setAttribute('aria-expanded',String(open))});

  wrap.addEventListener('keydown',event=>{if(event.key==='Escape'){menu.hidden=true;trigger.setAttribute('aria-expanded','false');trigger.focus()}});

  filterWidgets.push({menu,trigger,refresh});refresh();

}

document.addEventListener('click',event=>{for(const w of filterWidgets)if(!w.trigger.parentElement.contains(event.target)){w.menu.hidden=true;w.trigger.setAttribute('aria-expanded','false')}});


const localKey='bless.progress.checks.v1';
const keys=new Set();
for(const record of records){
  const start=record.entity ? record.entity+'|'+record.ref : record.title;
  let key=start, suffix=1;
  while(keys.has(key))key=start+'|'+(++suffix);
  keys.add(key);
  record.key=key;
  record.search=[record.title,record.desc,record.ref,...(record.classes||[]),...(record.races||[]),...record.cats]
      .join(' ').toLocaleLowerCase('ru');
}
let checked=new Set();
function temporary(){
  storageNote.textContent='Браузер запретил сохранение. Отметки доступны до закрытия страницы.';
}
function readLocal(){
  try{
    const list=JSON.parse(localStorage.getItem(localKey)||'[]');
    if(Array.isArray(list)) checked=new Set(list.filter(key=>keys.has(key)));
  }catch{temporary()}
}
readLocal();
window.addEventListener('storage',e=>{
  if(e.key===localKey||e.key===null){readLocal();render()}
});
function mark(record,button){
  const active=!checked.has(record.key);
  if(active)checked.add(record.key);else checked.delete(record.key);
  try{localStorage.setItem(localKey,JSON.stringify([...checked]))}catch{temporary()}
  button.setAttribute('aria-pressed',String(active));
  if(stage.value==='verified'||exclusions.get('stage').has('verified'))render();
}
function filterMatch(id,value,x){
  switch(id){
    case 'cat':return x.cats.includes(value);
    case 'entity':return value==='other'?!x.entity:x.entity===value;
    case 'individual':return value==='yes'?x.individual===true:x.individual===false;
    case 'klass':return x.classes?.includes(value);
    case 'race':return x.races?.includes(value);
    case 'version':return x.versions?.includes(value)||releaseById.get(value)?.has(x.title);
    case 'stage':return value==='verified'?checked.has(x.key):value==='unknown'?!x.stages?.length:x.stages?.includes(value);
  }
  return false;
}
function card(x){
  const article=node('article','card');
  article.append(node('h3','',x.title));
  if(x.desc) article.append(node('p','',x.desc));
  const pills=node('div','pills');
  for(const label of x.stages||['Этап не определён']) pills.append(node('span','pill',label));
  article.append(pills);
  const meta=[x.classes?.join(', '),x.races?.join(', '),x.ref?'ID '+x.ref:''].filter(Boolean);
  if(meta.length)article.append(node('p','source',meta.join(' · ')));
  if(x.clothing)article.append(node('p','source','Обычные параметры одежды проверяются на трёх комплектах. Особые эффекты рассматриваются отдельно.'));
  if(x.individual!==undefined)article.append(node('p','source',x.individual?'Есть отдельная задача':'Связь с отдельной задачей не установлена'));
  if(x.updated)article.append(node('p','source','Обновлено '+x.updated.split('-').reverse().join('.')));
  const check=node('div','verification');
  const button=node('button','','Проверено');
  button.type='button';
  button.title='Отметить или снять отметку в этом браузере';
  button.setAttribute('aria-label','Проверено · '+x.title);
  button.setAttribute('aria-pressed',String(checked.has(x.key)));
  button.addEventListener('click',()=>mark(x,button));
  check.append(button);article.append(check);
  return article;
}
function render(){
  const words=q.value.trim().toLocaleLowerCase('ru').split(/\s+/).filter(Boolean);
  const filters=fields.slice(1).filter(f=>f.value).map(f=>[f.id,f.value]);
  const excluded=[];
  for(const [id,values] of exclusions)for(const value of values)excluded.push([id,value]);
  const filtered=records.filter(x=>words.every(w=>x.search.includes(w))
    && filters.every(([id,value])=>filterMatch(id,value,x))
    && !excluded.some(([id,value])=>filterMatch(id,value,x)));
  counter.textContent='Найдено '+filtered.length+' из '+records.length;
  out.replaceChildren();
  const grid=node('div','grid');
  const rows=filtered.slice(0,limit);
  for(const name of categoryOrder){
    if(cat.value&&cat.value!==name)continue;
    for(const x of rows) if(cat.value||x.cats[0]===name)grid.append(card(x));
  }
  out.append(grid);
  more.hidden=filtered.length<=limit;
  if(!filtered.length)out.append(node('p','','Ничего не найдено. Измените фильтры или запрос.'));
}
function showPanel(){
  const versions=location.hash==='#versions';
  byId('tasks-panel').hidden=versions;
  byId('versions-panel').hidden=!versions;
  byId('tab-tasks').setAttribute('aria-pressed',String(!versions));
  byId('tab-versions').setAttribute('aria-pressed',String(versions));
}
byId('tab-tasks').addEventListener('click',()=>{location.hash='tasks'});
byId('tab-versions').addEventListener('click',()=>{location.hash='versions'});
window.addEventListener('hashchange',showPanel);
showPanel();
function renderReleases(){
  const target=document.getElementById('release-results');
  target.replaceChildren();
  const ordered=[...releases].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.time||'').localeCompare(a.time||'')||a.label.localeCompare(b.label,'ru'));
  const installed=ordered.filter(r=>r.status==='installed'&&r.kind!=='launcher');
  const prod=installed.find(r=>r.label.endsWith('· Прод'));
  const local=installed.find(r=>r.label.endsWith('· Локально'));
  target.append(node('p','release-notice','Дата и время указаны по Москве. Установка и проверка в игре учитываются отдельно.'));
  if(!ordered.length){
    target.append(node('p','release-notice','Версии недоступны. Откройте страницу на сайте или повторите загрузку позже.'));
    return;
  }
  let date=null, list=null;
  for(const r of ordered){
    if(date!==(r.date||'')){
      date=r.date||'';
      const day=node('section','release-day');
      const title=date?date.split('-').reverse().join('.'):'Дата не указана';
      day.append(node('h2','release-date',title));
      list=node('div','release-day-list');day.append(list);target.append(day);
    }
    const row=node('article','release-row'), meta=node('div','release-meta');
    const heading=node('h3','release-label',r.label);
    heading.append(node('span','release-count',String(r.items.length)));meta.append(heading);
    const states={implemented:'Реализовано',built:'Собрано',installed:'Установлено'};
    let status=states[r.status]||'Историческая запись';
    if(r.time)status+=' в '+r.time+' МСК';
    const current=r===prod||r===local;
    if(current)status=(r===prod?'Последняя установка на проде':'Последняя локальная установка')+(r.time?' · '+r.time+' МСК':'');
    meta.append(node('span','release-state'+(current?' release-current':''),status));
    const changes=node('ul','release-changes');
    for(const title of r.items){
      const item=node('li','',title);changes.append(item);
    }

    row.append(meta,changes);list.append(row);
  }
}

function parseReleases(source){
  if(!Array.isArray(source))throw new Error('Неверный формат списка версий');
  return source.filter(r=>r&&/^release-\d{4,}$/.test(r.id)&&typeof r.label==='string'&&
    typeof r.date==='string'&&(!r.time||typeof r.time==='string')&&Array.isArray(r.items)&&r.items.every(item=>typeof item==='string'));
}
async function loadReleases(){
  try{
    const response=await fetch('./versions.json',{cache:'no-store',credentials:'omit',mode:'same-origin',referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('Список версий недоступен');
    releases=parseReleases(await response.json());
  }catch{
    try{releases=parseReleases(JSON.parse(byId('release-registry').textContent))}catch{releases=[]}
  }
  const taskVersions=new Set(records.flatMap(x=>x.versions||[]));
  const titles=new Set(records.map(x=>x.title));
  for(const r of releases){
    releaseById.set(r.id,new Set(r.items));
    if(!taskVersions.has(r.id)&&!r.items.some(title=>titles.has(title)))continue;
    const option=node('option','',r.label+(r.date?' · '+r.date.split('-').reverse().join('.'):''));
    option.value=r.id;version.append(option);
  }
  refreshFilterWidgets();renderReleases();
}
fields.forEach(f=>f.addEventListener(f===q?'input':'change',()=>{limit=60;render()}));
byId('reset').addEventListener('click',()=>{
  fields.forEach(x=>x.value='');exclusions.forEach(x=>x.clear());
  refreshFilterWidgets();limit=60;render();
});
more.addEventListener('click',()=>{limit+=60;render()});
render();loadReleases();
})();
