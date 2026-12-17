const {neon}=require('@neondatabase/serverless'),crypto=require('crypto');
const sql=neon(process.env.DATABASE_URL);
const SEC=process.env.AUTH_SECRET||process.env.ADMIN_PASSWORD||'';
const sig=e=>crypto.createHmac('sha256',SEC).update(String(e)).digest('hex');
const authed=q=>{const[e,s]=(q.headers.authorization||'').replace('Bearer ','').split('.');return !!SEC&&!!e&&!!s&&Date.now()<+e&&s.length===64&&crypto.timingSafeEqual(Buffer.from(s),Buffer.from(sig(e)))};
const h=x=>crypto.createHash('sha256').update(String(x)).digest();
const T=(v,n)=>String(v??'').trim().slice(0,n),N=v=>Math.max(0,parseInt(v)||0);
const adj=async(items,k)=>{for(const it of items){const[v]=await sql`select sizes from variants where id=${it.vid}`;if(v){const s=v.sizes;s[it.size]=Math.max(0,N(s[it.size])+k*it.qty);await sql`update variants set sizes=${JSON.stringify(s)}::jsonb where id=${it.vid}`}await sql`update products set sold=greatest(0,sold-${k*it.qty}) where id=${it.pid}`}};
const VQ=`coalesce(json_agg(json_build_object('id',v.id,'color',v.color,'hex',v.hex,'image',v.image,'sizes',v.sizes) order by v.id) filter(where v.id is not null),'[]'::json)`;
module.exports=async(req,res)=>{
res.setHeader('Cache-Control','no-store');
const a=req.query.a,b=req.body||{},fail=(c,m)=>res.status(c).json({error:m});
try{
if(a==='products')return res.json(await sql.query(`select p.id,p.name,p.category,p.description,p.price,p.old_price,p.badge,${VQ} variants from products p left join variants v on v.product_id=p.id where p.active group by p.id order by p.id desc`));
if(a==='settings'){const r=await sql`select key,value from settings`;return res.json(Object.fromEntries(r.map(x=>[x.key,x.value])))}
if(a==='order'&&req.method==='POST'){
const name=T(b.name,80),phone=T(b.phone,20),wilaya=T(b.wilaya,60),commune=T(b.commune,80),city=[wilaya,commune].filter(Boolean).join(' - '),address=T(b.address,200);
if(name.length<2||!/^[0-9+\s]{8,16}$/.test(phone)||wilaya.length<2||commune.length<2)return fail(400,'يرجى تعبئة الاسم ورقم الهاتف والولاية والبلدية بشكل صحيح');
const items=[];let total=0;
for(const r of(Array.isArray(b.items)?b.items:[]).slice(0,10)){const qty=N(r.qty),size=T(r.size,10);
const[x]=await sql`select p.id pid,p.name,p.price,v.id vid,v.color,v.sizes from variants v join products p on p.id=v.product_id where v.id=${+r.vid||0} and p.active`;
if(!x||qty<1||N(x.sizes[size])<qty)return fail(409,'الكمية المطلوبة غير متوفرة');
items.push({pid:x.pid,vid:x.vid,name:x.name,color:x.color,size,qty,price:x.price});total+=x.price*qty}
if(!items.length)return fail(400,'لا يوجد منتج في الطلب');
await adj(items,-1);
const[o]=await sql`insert into orders(name,phone,city,address,items,total) values(${name},${phone},${city},${address},${JSON.stringify(items)}::jsonb,${total}) returning id`;
return res.json({id:o.id,total})}
if(a==='login'){if(!process.env.ADMIN_PASSWORD||!crypto.timingSafeEqual(h(b.password),h(process.env.ADMIN_PASSWORD)))return fail(401,'كلمة المرور خاطئة');const e=Date.now()+6048e5;return res.json({token:e+'.'+sig(e)})}
if(!authed(req))return fail(401,'غير مصرح');
if(a==='setup'){for(const q of ["create table if not exists products(id serial primary key,name text not null,category text not null default '',description text not null default '',price int not null default 0,old_price int,badge text not null default '',active boolean not null default true,sold int not null default 0,created_at timestamptz not null default now())", "create table if not exists variants(id serial primary key,product_id int not null references products(id) on delete cascade,color text not null,hex text not null default '#999999',image text not null default '',sizes jsonb not null default '{}'::jsonb)", "create table if not exists orders(id serial primary key,name text not null,phone text not null,city text not null default '',address text not null default '',items jsonb not null,total int not null,status text not null default 'new',created_at timestamptz not null default now())", "create table if not exists settings(key text primary key,value text not null default '')"])await sql.query(q);
const[c]=await sql`select count(*)::int n from products`;
if(!c.n){const L=[['قميص الخلية',[['أبيض','#ffffff'],['أسود','#111111'],['رمادي داكن','#4b4f55'],['رمادي فاتح','#c3c6ca'],['أزرق ملكي','#2455c8']]],['أقمصة المقلمات',[['أسود','#111111'],['أزرق كحلي','#14284b'],['أزرق فاتح','#8fc0ea']]],['أقمصة سادة',[['أبيض','#ffffff'],['أسود','#111111'],['أزرق','#2f6fd6']]]];
for(const[n,cs]of L){const[r]=await sql`insert into products(name,category,price,active) values(${n},${n},0,false) returning id`;for(const[k,x]of cs)await sql`insert into variants(product_id,color,hex,sizes) values(${r.id},${k},${x},${'{"52/20":10,"52/22":10,"52/24":10,"54/20":10,"54/22":10,"54/24":10,"56/20":10,"56/22":10,"56/24":10,"58/20":10,"58/22":10,"58/24":10,"60/20":10,"60/22":10,"60/24":10}'}::jsonb)`}}
return res.json({ok:1})}
if(a==='admin_products')return res.json(await sql.query(`select p.*,${VQ} variants from products p left join variants v on v.product_id=p.id group by p.id order by p.id desc`));
if(a==='orders')return res.json(await sql`select * from orders order by id desc limit 200`);
if(a==='stats'){const[s]=await sql`select (count(*) filter(where status<>'cancelled'))::int orders,(count(*) filter(where status='new'))::int fresh,coalesce(sum(total) filter(where status<>'cancelled'),0)::int revenue from orders`;const[q]=await sql`select coalesce(sum(sold),0)::int pieces from products`;return res.json({...s,...q})}
if(a==='sign'){const{CLOUDINARY_CLOUD_NAME:c,CLOUDINARY_API_KEY:k,CLOUDINARY_API_SECRET:s}=process.env;if(!c||!k||!s)return fail(501,'Cloudinary غير مُعدّ بعد');const t=Math.floor(Date.now()/1e3),f='alkaram';return res.json({cloud:c,key:k,timestamp:t,folder:f,signature:crypto.createHash('sha1').update(`folder=${f}&timestamp=${t}${s}`).digest('hex')})}
if(a==='save_product'){
const p={name:T(b.name,120),category:T(b.category,60),description:T(b.description,1000),price:N(b.price),old:N(b.old_price)||null,badge:T(b.badge,120),active:b.active!==false};
if(!p.name)return fail(400,'اسم المنتج مطلوب');
let id=+b.id||0;
if(id)await sql`update products set name=${p.name},category=${p.category},description=${p.description},price=${p.price},old_price=${p.old},badge=${p.badge},active=${p.active} where id=${id}`;
else{const[r]=await sql`insert into products(name,category,description,price,old_price,badge,active) values(${p.name},${p.category},${p.description},${p.price},${p.old},${p.badge},${p.active}) returning id`;id=r.id}
const seen=new Set(),qs=[sql`select pg_advisory_xact_lock(${id})`,sql`delete from variants where product_id=${id}`];
for(const v of(Array.isArray(b.variants)?b.variants:[]).slice(0,20)){const c=T(v.color,40);if(!c||seen.has(c))continue;seen.add(c);const sz={};for(const[k,n]of Object.entries(v.sizes||{}).slice(0,30))sz[T(k,6)]=N(n);
qs.push(sql`insert into variants(product_id,color,hex,image,sizes) values(${id},${c},${T(v.hex,9)},${T(v.image,400)},${JSON.stringify(sz)}::jsonb)`)}
await sql.transaction(qs);
return res.json({id})}
if(a==='del_product'){await sql`delete from products where id=${+b.id||0}`;return res.json({ok:1})}
if(a==='order_status'){const[o]=await sql`select status,items from orders where id=${+b.id||0}`;if(!o||!['new','confirmed','shipped','delivered','cancelled'].includes(b.status))return fail(400,'طلب غير صحيح');
if(b.status==='cancelled'&&o.status!=='cancelled')await adj(o.items,1);
if(o.status==='cancelled'&&b.status!=='cancelled')await adj(o.items,-1);
await sql`update orders set status=${b.status} where id=${+b.id}`;return res.json({ok:1})}
if(a==='save_settings'){for(const k of['phone','announcement','currency'])await sql`insert into settings(key,value) values(${k},${T(b[k],200)}) on conflict(key) do update set value=excluded.value`;return res.json({ok:1})}
return fail(404,'غير موجود');
}catch(e){console.error(e);return fail(500,'حدث خطأ في الخادم')}};
