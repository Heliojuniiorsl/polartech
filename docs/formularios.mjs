export const models={
  instalacao:'Instalação de ar-condicionado', manutencao:'Manutenção de ar-condicionado',
  limpeza:'Higienização de ar-condicionado', industrial:'Instalação industrial',
  comercial:'Refrigeração comercial', domestica:'Geladeiras e freezers',
  camara:'Câmaras frias', outro:'Outro serviço de refrigeração'
};
export const customTypes={texto:'Texto curto',descricao:'Texto longo',numero:'Número',lista:'Lista de opções',data:'Data',email:'E-mail',telefone:'Telefone'};
export const air=['instalacao','manutencao','limpeza'];

export function baseFields(model) {
  const industrial=model==='industrial', ac=air.includes(model);
  const items=[];
  const add=(id,nome,obrigatorio=true)=>items.push({id,nome,obrigatorio});
  if(model!=='outro') add('equipment',industrial?'Tipo de sistema':ac?'Modelo do aparelho':'Equipamento');
  if(industrial) {
    add('company','Empresa',false);
    add('size','Área aproximada em m²',false);
  } else if(model!=='outro') {
    add('quantity','Quantidade');
    if(ac) add('capacity','Capacidade (BTUs)');
    else add('need','Tipo de serviço');
  }
  add('building','Tipo de imóvel');
  add('customer',industrial?'Nome do responsável':'Seu nome');
  if(industrial) {
    add('city','Cidade');
    add('district','Bairro');
  } else add('area','Cidade e bairro');
  add('notes','Detalhes do serviço',model==='outro');
  return items;
}

export function newForm(model,id=model) {
  return {id,modelo:model,nome:models[model],campos:baseFields(model)};
}

const text=(value,max)=>{
  if(typeof value!=='string'||!value.trim()||value.length>max) throw new Error('Confira os nomes e opções dos formulários.');
  return value.trim();
};

export function validateForms(data) {
  const forms=data.formularios??Object.keys(models).map(id=>{
    const form=newForm(id);
    if(id==='industrial')form.nome=data.tituloIndustrial;
    return form;
  });
  if(!Array.isArray(forms)||forms.length>32) throw new Error('O limite é de 32 formulários.');
  const used=new Set();
  return forms.map(f=>{
    if(!f || typeof f.modelo!=='string' || !Object.hasOwn(models,f.modelo) || typeof f.id!=='string' ||
      (f.id!==f.modelo&&!/^form-[a-z0-9-]{1,48}$/.test(f.id)) || used.has(f.id)) throw new Error('Identificação de formulário inválida.');
    used.add(f.id);
    const nome=text(f.nome,75);
    if(!Array.isArray(f.campos)||!f.campos.length||f.campos.length>24) throw new Error('Mantenha de 1 a 24 campos em '+nome+'.');
    const basic=baseFields(f.modelo);
    const ids=new Set();
    const campos=f.campos.map(c=>{
      if(!c||typeof c.id!=='string'||ids.has(c.id)) throw new Error('Campo repetido ou inválido em '+nome+'.');
      ids.add(c.id);
      const field={id:c.id,nome:text(c.nome,70),obrigatorio:c.obrigatorio===true};
      if(basic.some(b=>b.id===c.id))return field;
      if(!/^extra-[a-z0-9-]{1,48}$/.test(c.id) || typeof c.tipo!=='string' || !Object.hasOwn(customTypes,c.tipo))throw new Error('Tipo de campo inválido.');
      field.tipo=c.tipo;
      if(c.tipo==='lista') {
        field.opcoes=text(c.opcoes,600).split(/\r?\n/).map(s=>s.trim()).filter(Boolean).join('\n');
        if(!field.opcoes)throw new Error('Preencha as opções da lista.');
      }
      return field;
    });
    return {id:f.id,modelo:f.modelo,nome,campos};
  });
}
