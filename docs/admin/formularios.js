import {models,baseFields,customTypes,newForm} from '../formularios.mjs';

let current;
function node(tag,css,text) {
  const el=document.createElement(tag);
  if(css)el.className=css;
  if(text)el.textContent=text;
  return el;
}
function button(text,action,css='',disabled=false) {
  const el=node('button',css,text);
  el.type='button';
  el.disabled=disabled;
  el.onclick=action;
  return el;
}
function select(label,options,value) {
  const el=node('select');
  el.setAttribute('aria-label',label);
  for(const [key,title] of options)el.add(new Option(title,key));
  if(value!==undefined)el.value=value;
  return el;
}
function row(...children) {
  const box=node('div','form-tools');
  box.append(...children);
  return box;
}

export function drawForms(editor,draft,input,schedule,preview) {
  const forms=draft.formularios;
  const active=forms.find(f=>f.id===current) || forms[0];
  current=active?.id;
  function repaint(changed=true) {
    editor.replaceChildren();
    drawForms(editor,draft,input,schedule,preview);
    if(changed)schedule();
    else preview();
  }
  const picker=select('Formulário para editar',forms.map(f=>[f.id,f.nome]),current);
  picker.onchange=()=>{current=picker.value;repaint(false);};
  const add=node('details','new-form');
  add.open=!active;
  const base=select('Modelo de formulário',Object.entries(models),'outro');
  const name=node('input');
  name.placeholder='Nome do novo formulário';
  name.setAttribute('aria-label',name.placeholder);
  name.maxLength=75;
  const create=button('Criar formulário',()=>{
    const original=base.value;
    current=forms.some(f=>f.id===original)?'form-'+crypto.randomUUID():original;
    const created=newForm(original,current);
    if(name.value.trim())created.nome=name.value.trim();
    else if(forms.some(f=>f.nome===created.nome))created.nome+=' (cópia)';
    forms.push(created);
    repaint();
  },'link-action',forms.length>=32);
  name.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();create.click();}};
  const group=node('div','field');
  group.append('Modelo inicial',base,name,create);
  add.append(node('summary',null,'Adicionar formulário'),group);
  editor.append(add);
  if(!active){
    editor.append(node('p','help','Sem formulários, os pedidos seguem direto para o WhatsApp.'));
    return;
  }
  const choose=node('label','field','Formulário para editar');
  choose.append(picker);
  editor.append(choose);
  const heading=input(editor,active,'nome','Nome do formulário',75);
  heading.addEventListener('input',()=>{picker.selectedOptions[0].textContent=active.nome;});
  const index=forms.indexOf(active);
  function move(list,from,by){
    list.splice(from+by,0,...list.splice(from,1));repaint();
  }
  editor.append(row(
    button('Subir',()=>move(forms,index,-1),'',index===0),
    button('Descer',()=>move(forms,index,1),'',index===forms.length-1),
    button('Remover formulário',()=>{
      if(!confirm('Remover “'+active.nome+'” e seus campos?'))return;
      forms.splice(index,1);current=forms[index]?.id;repaint();
    },'danger')
  ));
  editor.append(node('h2','field-title','Campos do pedido'));
  const fields=active.campos;
  const basic=baseFields(active.modelo);
  for (const [i,field] of fields.entries()) {
    const panel=node('details','question');
    const summary=node('summary',null,field.nome);
    panel.append(summary);
    const title=input(panel,field,'nome','Nome do campo',70);
    title.addEventListener('input',()=>{summary.textContent=field.nome;});
    if(field.tipo) {
      const type=select('Tipo de campo',Object.entries(customTypes),field.tipo);
      const label=node('label','field','Tipo de campo');
      label.append(type);panel.append(label);
      type.onchange=()=>{
        field.tipo=type.value;
        if(field.tipo==='lista')field.opcoes||='Sim\nNão';
        else delete field.opcoes;
        repaint();editor.querySelectorAll('.question')[i].open=true;
      };
      if(field.tipo==='lista')input(panel,field,'opcoes','Opções, uma por linha',600);
    }
    const required=node('label','check','Obrigatório');
    const check=node('input');
    check.type='checkbox';check.checked=field.obrigatorio;
    check.onchange=()=>{field.obrigatorio=check.checked;schedule();};
    required.prepend(check);panel.append(required);
    panel.append(row(
      button('Subir',()=>move(fields,i,-1),'',i===0),
      button('Descer',()=>move(fields,i,1),'',i===fields.length-1),
      button('Remover campo',()=>{fields.splice(i,1);repaint();},'danger',fields.length===1)
    ));
    editor.append(panel);
  }
  const restore=basic.filter(b=>!fields.some(f=>f.id===b.id));
  const type=select('Campo para adicionar',[
    ...Object.entries(customTypes),...restore.map(b=>[b.id,'Restaurar '+b.nome])
  ]);
  const fieldPicker=node('div','field');
  fieldPicker.append(type);
  editor.append(fieldPicker,button('Adicionar campo',()=>{
    const added=restore.find(b=>b.id===type.value)||{
      id:'extra-'+crypto.randomUUID(), nome:'Novo campo',tipo:type.value,obrigatorio:false
    };
    if(added.tipo==='lista')added.opcoes='Sim\nNão';
    fields.push(added);
    repaint();
    const panel=[...editor.querySelectorAll('.question')].at(-1);
    panel.open=true;
    const title=panel.querySelector('input');
    title.focus();title.select();
  },'link-action',fields.length>=24));
}
