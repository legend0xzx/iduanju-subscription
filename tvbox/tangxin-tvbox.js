// 糖心Vlog TVBox JS 爬虫源 (type 3, catvod/FongMi JS spider 接口)
// 由糖心插件 v1.0.17 网页免登录线路转换: 不含任何账号 token, 不走加密接口.
// 分类: 精选/作者/最新/原创/网黄/福利姬/国产; 作者详情展开其全部作品为集数; 搜索走站点公开索引; HLS 播放带 Referer.
// 兼容: FongMi/catvod 提供的 req() 与标准 fetch() 两种网络环境.
async function httpGet(url,headers){
  if(typeof req!=='undefined'){
    const r=await req(url,{method:'get',headers:headers});
    if(typeof r==='string')return {status:200,body:r};
    return {status:(r&&(r.code||r.status))||200,body:(r&&(r.content!=null?r.content:r.body))||''};
  }
  const r=await fetch(url,{method:'GET',headers:headers});
  return {status:r.status,body:await r.text()};
}
// 糖心Vlog MyDouyin 插件：由 i短剧插件 v1.0.17 的网页免登录线路转换。
// 不含任何账号 token、不走加密接口；分类/作者/搜索/详情/播放均走站点公开网页与搜索索引。
function str(v){return v==null?'':String(v).trim()}
function hostOf(base){return base.replace('https://','')}
const WEB_BASES=['https://tangxinvlog.app','https://tangxin01.xyz','https://txxkl7s60j.com','https://tx01.me'];
const WEB_UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1';
let webBase=null,webModeUntil=0,webDiag='',indexTextCache='',indexPromise=null,indexTotal=0,webHomeCache=null;
const webFail={},webSearchCache={};
function webCandidates(){
  const list=webBase?[webBase].concat(WEB_BASES.filter(b=>b!==webBase)):WEB_BASES.slice();
  const fresh=list.filter(b=>!(webFail[b]&&Date.now()-webFail[b]<60000));
  return fresh.length?fresh:list;
}
function webAll404(){return !!webDiag&&webDiag.split('; ').every(d=>d.indexOf(':HTTP 404')>=0)}
async function fetchWeb(path,timeout,validate){
  const diags=[];
  for(const base of webCandidates()){
    try{
      const r=await httpGet(base+path,{'User-Agent':WEB_UA,Accept:'text/html,application/json,*/*','Accept-Language':'zh-CN,zh;q=0.9',Referer:base+'/'});
      const body=r?r.body:'';
      if(!r||r.status<200||r.status>=300||!body){diags.push(hostOf(base)+':HTTP '+(r?r.status:0));webFail[base]=Date.now();continue}
      if(validate&&!validate(body)){diags.push(hostOf(base)+':内容异常(可能被拦截)');webFail[base]=Date.now();continue}
      webBase=base;delete webFail[base];webDiag='';
      return body;
    }catch(e){diags.push(hostOf(base)+':网络不通');webFail[base]=Date.now()}
  }
  webDiag=diags.join('; ');
  throw new Error('网页线路不可用['+webDiag+']');
}
function stripTags(s){
  return String(s||'').replace(/<[^>]*>/g,' ')
    .replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ')
    .replace(/&#x([0-9a-fA-F]+);/g,(m,h)=>String.fromCharCode(parseInt(h,16)))
    .replace(/&#(\d+);/g,(m,d)=>String.fromCharCode(parseInt(d,10)))
    .replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
}
function webCover(slug,cover){
  let u=str(cover).replace(/&amp;/g,'&');
  if(u.indexOf('//')===0)u='https:'+u;
  if(u.charAt(0)==='/')u=(webBase||WEB_BASES[0])+u;
  if(u.indexOf('http://')===0)u='https://'+u.slice(7);
  if(!u&&slug)u='https://t.5gcdn.xyz/videos/'+slug+'/cover.jpg';
  return u;
}
function webItem(slug,title,cover,actor,duration){
  return {id:'web:'+slug,title:(str(title)||('糖心Vlog '+slug)).slice(0,200),cover:webCover(slug,cover),remarks:str(duration),actors:actor?[str(actor)]:[],orientation:'landscape'};
}
// 列表页:锁定 article.card 卡片容器,块内分别取字段
function parseWebCards(html){
  const out=[],seen={},parts=String(html||'').split('<article class="card"');
  for(let i=1;i<parts.length;i++){
    const b=parts[i];
    let mv=/class="cover-link"\s+href="\/v\/([^"\/]+)\/"/.exec(b);
    if(!mv)mv=/href="\/v\/([^"\/]+)\/"/.exec(b);
    if(!mv)continue;
    const slug=mv[1];
    if(seen[slug])continue;
    seen[slug]=1;
    const mi=/<img[^>]*>/.exec(b),imgTag=mi?mi[0]:'';
    const ms=/src="([^"]+)"/.exec(imgTag),ma=/alt="([^"]*)"/.exec(imgTag);
    const mt=/<h3 class="title"[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/.exec(b);
    const title=stripTags(mt?mt[1]:'')||stripTags(ma?ma[1]:'');
    const md=/<span class="duration"[^>]*>\s*([^<]+?)\s*<\/span>/.exec(b);
    const mu=/class="nickname"[^>]*>([\s\S]*?)<\/a>/.exec(b);
    out.push(webItem(slug,title,ms?ms[1]:'',stripTags(mu?mu[1]:'').replace(/^@/,''),md?md[1]:''));
  }
  return out;
}
// 搜索索引流式扫描(不整包 JSON.parse,避免大对象占内存);失败不锁死,下次可重试
function loadIndex(){
  if(indexTextCache)return Promise.resolve(indexTextCache);
  if(indexPromise)return indexPromise;
  indexPromise=fetchWeb('/search-index.json',25000,t=>t.trim().charAt(0)==='[')
    .then(t=>{indexTextCache=t;indexPromise=null;return t},e=>{indexPromise=null;throw e});
  return indexPromise;
}
function idxSkipWs(t,i){while(i<t.length){const c=t.charCodeAt(i);if(c===32||c===10||c===13||c===9)i++;else break}return i}
function idxReadStr(t,i){
  let out='',start=i+1;i++;
  while(i<t.length){
    const c=t.charCodeAt(i);
    if(c===92){
      out+=t.slice(start,i);
      const n=t.charAt(i+1);
      if(n==='u'){out+=String.fromCharCode(parseInt(t.slice(i+2,i+6),16)||0);i+=6}
      else{out+=n==='n'?'\n':n==='t'?'\t':n==='r'?'\r':n;i+=2}
      start=i;
    }else if(c===34){out+=t.slice(start,i);return {v:out,i:i+1}}
    else i++;
  }
  return {v:out,i:i};
}
function idxReadEntry(t,i){
  const arr=[];i++;
  while(i<t.length){
    i=idxSkipWs(t,i);
    const c=t.charAt(i);
    if(c===']')return {v:arr,i:i+1};
    if(c===','){i++;continue}
    if(c==='"'){const r=idxReadStr(t,i);arr.push(r.v);i=r.i;continue}
    if(c==='['){
      const tags=[];i++;
      while(i<t.length){
        i=idxSkipWs(t,i);
        if(t.charAt(i)===']'){i++;break}
        if(t.charAt(i)===','){i++;continue}
        if(t.charAt(i)==='"'){const x=idxReadStr(t,i);tags.push(x.v);i=x.i}else i++;
      }
      arr.push(tags);continue;
    }
    let j=i;while(j<t.length&&',]'.indexOf(t.charAt(j))<0)j++;
    arr.push(t.slice(i,j));i=j;
  }
  return {v:arr,i:i};
}
// handler(entry,seq) 返回 true 停止;entry=[slug,title,actor,tags[],duration,desc]
function scanIndex(handler){
  const t=indexTextCache;
  let i=idxSkipWs(t,0);
  if(t.charAt(i)!=='[')throw new Error('搜索索引格式异常');
  i=idxSkipWs(t,i+1);
  let seq=0;
  while(i<t.length){
    const c=t.charAt(i);
    if(c===']')break;
    if(c===','){i=idxSkipWs(t,i+1);continue}
    if(c==='['){const r=idxReadEntry(t,i);i=r.i;seq++;if(handler(r.v,seq)===true)return seq}
    else i++;
  }
  indexTotal=seq;
  return seq;
}
function entryItem(e){return webItem(str(e[0]),stripTags(e[1]),'',stripTags(e[2]),str(e[4]))}
async function searchWeb(kw,page,pageSize){ pageSize=pageSize||24;
  const key=kw.toLowerCase();
  let hits=webSearchCache[key];
  if(!hits){
    await loadIndex();
    const tokens=key.split(/\s+/).filter(Boolean);
    hits=[];
    scanIndex(e=>{
      const title=String(e[1]||'').toLowerCase(),actor=String(e[2]||'').toLowerCase(),
        tags=(e[3]||[]).join(' ').toLowerCase(),desc=String(e[5]||'').toLowerCase();
      let score=0;
      for(const tok of tokens){
        let s=0;
        if(title.indexOf(tok)>=0)s+=6;
        if(actor.indexOf(tok)>=0)s+=5;
        if(tags.indexOf(tok)>=0)s+=4;
        if(desc.indexOf(tok)>=0)s+=1;
        if(!s){score=0;break}
        score+=s;
      }
      if(score)hits.push({score:score,seq:hits.length,entry:e});
      return hits.length>=3000;
    });
    hits.sort((a,b)=>b.score-a.score||a.seq-b.seq);
    webSearchCache[key]=hits;
  }
  const start=(page-1)*pageSize;
  return {items:hits.slice(start,start+pageSize).map(h=>entryItem(h.entry)),hasMore:start+pageSize<hits.length};
}
async function webLatest(page,pageSize){
  pageSize=pageSize||24;
  await loadIndex();
  const start=(page-1)*pageSize,items=[],knownTotal=indexTotal;
  scanIndex((e,seq)=>{
    if(seq>start&&seq<=start+pageSize)items.push(entryItem(e));
    if(knownTotal&&seq>start+pageSize)return true; // 总数已知时扫够一页就停
    return false;
  });
  return {items:items,hasMore:start+pageSize<indexTotal};
}
async function webHomeItems(){
  if(webHomeCache&&Date.now()-webHomeCache.at<5*60*1000)return webHomeCache.items;
  const html=await fetchWeb('/',15000,t=>t.indexOf('<article class="card"')>=0);
  const items=parseWebCards(html);
  if(!items.length)throw new Error('网页首页没有取到内容');
  webHomeCache={at:Date.now(),items:items};
  return items;
}
async function webTag(tag,page){
  const path='/tag/'+encodeURIComponent(tag)+'/'+(page>1?page+'/':'');
  let html;
  try{html=await fetchWeb(path,15000,t=>t.indexOf('<article class="card"')>=0||/共\s*[\d,]+\s*部/.test(t))}
  catch(e){if(webAll404())return {items:[],hasMore:false};throw e}
  const items=parseWebCards(html);
  if(!items.length)return {items:[],hasMore:false};
  const mp=/第\s*(\d+)\s*\/\s*(\d+)\s*页/.exec(html);
  return {items:items,hasMore:mp?page<parseInt(mp[2],10):items.length>=24};
}

// ===== 作者体系(1.0.14 新增):站点 /a/ 列全部作者(按作品数降序),/a/<名>/ 为其作品页 =====
let authorListCache=null;const authorWorksCache={};
async function loadAuthors(){
  if(authorListCache)return authorListCache;
  const html=await fetchWeb('/a/',20000,t=>t.indexOf('artist-cloud')>=0);
  const list=[],seen={};
  const re=/href="\/a\/([^"\/]+)\/"[^>]*>\s*<span class="name"[^>]*>\s*([^<]+?)\s*<\/span>\s*<span class="num"[^>]*>\s*(\d+)\s*<\/span>/g;
  let m;
  while((m=re.exec(html))){
    let name=stripTags(m[2]);
    try{const dec=decodeURIComponent(m[1]);if(dec)name=dec}catch(e){}
    if(!name||seen[name])continue;
    seen[name]=1;
    list.push({name:name,count:parseInt(m[3],10)||0,cover:''});
  }
  if(!list.length)throw new Error('作者列表解析失败,站点结构可能已变更');
  // 作者图:用搜索索引里该作者首作封面(索引与 /a/ 同源,作者字段严格对应)
  try{
    await loadIndex();
    const firstCover={};
    scanIndex(e=>{
      const a=stripTags(e[2]);
      if(a&&!firstCover[a])firstCover[a]=webCover(str(e[0]),'');
      return false;
    });
    for(const a of list)if(firstCover[a.name])a.cover=firstCover[a.name];
  }catch(e){/* 索引失败不挡作者列表,只是没图 */}
  authorListCache=list;
  return list;
}
async function authorListPage(page,pageSize){
  pageSize=pageSize||60;
  const list=await loadAuthors();
  const start=(page-1)*pageSize;
  return {items:list.slice(start,start+pageSize).map(a=>({id:'author:'+a.name,title:a.name,cover:a.cover,remarks:a.count?a.count+' 部作品':'作者',actors:[a.name],tags:['作者'],orientation:'landscape'})),hasMore:start+pageSize<list.length,total:list.length};
}
function authorNameOf(id){
  const name=str(String(id||'').slice(7));
  if(!name||name.length>60||/[\/\\|\u0000-\u001f]/.test(name))throw new Error('未知作者');
  return name;
}
async function authorAllWorks(name){
  if(authorWorksCache[name])return authorWorksCache[name];
  const base='/a/'+encodeURIComponent(name)+'/';
  let firstHtml;
  try{firstHtml=await fetchWeb(base,20000,t=>t.indexOf('<article class="card"')>=0||/共\s*[\d,]+\s*部/.test(t))}
  catch(e){if(webAll404())throw new Error('未找到该作者');throw e}
  const mp=/第\s*(\d+)\s*\/\s*(\d+)\s*页/.exec(firstHtml);
  const totalPages=mp?parseInt(mp[2],10):1;
  const pages=[parseWebCards(firstHtml)];
  for(let start=2;start<=totalPages;start+=8){
    const batch=[];
    for(let pg=start;pg<Math.min(start+8,totalPages+1);pg++)batch.push(pg);
    const results=await Promise.all(batch.map(pg=>fetchWeb(base+pg+'/',20000,t=>t.indexOf('<article class="card"')>=0).then(parseWebCards).catch(()=>[])));
    for(const r of results)pages.push(r);
  }
  const seen={},items=[];
  for(const pg of pages)for(const it of pg){
    if(seen[it.id])continue;
    // 严格对应:卡片作者字段与作者名一致才收(站点个别串台卡片宁可丢弃不错配)
    if(it.actors&&it.actors.length&&it.actors[0]!==name)continue;
    seen[it.id]=1;items.push(it);
  }
  if(!items.length)throw new Error('未找到该作者或其暂无作品');
  authorWorksCache[name]=items;
  return items;
}

async function webDetailData(slug){
  let html;
  try{
    html=await fetchWeb('/v/'+encodeURIComponent(slug)+'/',15000,t=>t.indexOf('VideoObject')>=0||/<h1[\s>]/.test(t));
  }catch(e){
    if(webAll404())throw new Error('没找到这条视频');
    throw e;
  }
  let vo=null;
  const re=/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let m;
  while((m=re.exec(html))){
    try{const j=JSON.parse(m[1]);if(j&&j['@type']==='VideoObject'){vo=j;break}}catch(e){}
  }
  const mh=/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html);
  const title=stripTags(mh?mh[1]:'')||stripTags(vo&&vo.name);
  if(!title)throw new Error('没找到这条视频');
  const bylineAt=html.indexOf('class="byline"');
  const byline=bylineAt>=0?html.slice(bylineAt,bylineAt+2500):'';
  const ma=/class="nickname"[^>]*>\s*@?\s*([^<]*?)\s*</.exec(byline);
  let actor=stripTags(ma?ma[1]:'');
  if(!actor&&vo&&vo.creator&&vo.creator.name)actor=stripTags(vo.creator.name);
  const tags=[];
  const tagAt=html.indexOf('<ul class="tags"');
  if(tagAt>=0){
    const box=html.slice(tagAt,html.indexOf('</ul>',tagAt));
    const tr=/class="tag"[^>]*>\s*([^<]+?)\s*<\/a>/g;
    let tm;
    while((tm=tr.exec(box))){const tg=stripTags(tm[1]);if(tg&&tags.indexOf(tg)<0)tags.push(tg)}
  }
  if(!tags.length&&vo&&vo.keywords){
    for(const kw of String(vo.keywords).split(',')){const t2=stripTags(kw);if(t2&&tags.indexOf(t2)<0)tags.push(t2)}
  }
  let desc=stripTags(vo&&vo.description);
  if(desc===title)desc='';
  desc=desc.replace(/^剧情(?:详述|简介|介绍)[:：]?\s*/,'');
  let playUrl=str(vo&&vo.contentUrl);
  if(playUrl.indexOf('//')===0)playUrl='https:'+playUrl;
  if(playUrl.indexOf('http://')===0)playUrl='https://'+playUrl.slice(7);
  if(playUrl.indexOf('https://')!==0)playUrl='https://t.5gcdn.xyz/videos/'+slug+'/index.m3u8';
  return {slug:slug,title:title,cover:webCover(slug,vo&&vo.thumbnailUrl),desc:desc,actor:actor,tags:tags,playUrl:playUrl};
}
function webDetailResult(d){
  return {title:d.title,cover:d.cover,desc:d.desc,actors:d.actor?[d.actor]:[],orientation:'landscape',tags:d.tags,lines:[{name:'网页线路',episodes:[{id:'web:'+d.slug,name:'播放'}]}]};
}
function webPlayResult(d){
  // 播放域名校验 Referer,无 Referer 返回 403,必须带网页线路域名
  return {streams:[{name:'网页线路',url:d.playUrl,format:'hls',headers:{Referer:(webBase||WEB_BASES[0])+'/','User-Agent':WEB_UA}}]};
}

// ===== TVBox (catvod) 适配层 =====
const CLASSES=[
  {type_id:'featured',type_name:'精选'},
  {type_id:'authors',type_name:'作者'},
  {type_id:'latest',type_name:'最新'},
  {type_id:'tag-yc',type_name:'原创',tag:'原创'},
  {type_id:'tag-wh',type_name:'网黄',tag:'网黄'},
  {type_id:'tag-flj',type_name:'福利姬',tag:'福利姬'},
  {type_id:'tag-gc',type_name:'国产',tag:'国产'}
];
function toVod(it){
  return {vod_id:it.id,vod_name:it.title,vod_pic:it.cover||'',vod_remarks:it.remarks||'',
    vod_actor:(it.actors&&it.actors[0])||''};
}
function slugOf(id){id=str(id);return id.indexOf('web:')===0?id.slice(4):id}
function cleanEp(s){return str(s).replace(/[$#]/g,' ').slice(0,80)||'正片'}
async function init(cfg){}
async function home(filter){
  return JSON.stringify({class:CLASSES.map(c=>({type_id:c.type_id,type_name:c.type_name})),filters:{}});
}
async function homeVod(){
  const items=await webHomeItems();
  return JSON.stringify({list:items.map(toVod)});
}
async function category(tid,pg,filter,extend){
  const page=Math.max(1,parseInt(pg,10)||1);
  let r;
  if(tid==='authors')r=await authorListPage(page,60);
  else if(tid==='latest')r=await webLatest(page,24);
  else if(tid==='featured')r=page>1?{items:[],hasMore:false}:{items:await webHomeItems(),hasMore:false};
  else{
    const ch=CLASSES.filter(c=>c.type_id===tid)[0];
    r=ch&&ch.tag?await webTag(ch.tag,page):await webLatest(page,24);
  }
  const limit=tid==='authors'?60:24;
  return JSON.stringify({page:page,pagecount:r.hasMore?page+1:page,limit:limit,
    total:r.total||(r.hasMore?page*limit+1:(page-1)*limit+r.items.length),list:r.items.map(toVod)});
}
async function detail(id){
  id=str(id);
  if(id.indexOf('author:')===0){
    const name=authorNameOf(id);
    const works=await authorAllWorks(name);
    const list=await loadAuthors().catch(()=>[]);
    const hit=list.filter(a=>a.name===name)[0];
    return JSON.stringify({list:[{vod_id:id,vod_name:name,vod_pic:hit?hit.cover:'',
      vod_remarks:works.length+' 部作品',vod_actor:name,vod_content:works.length+' 部作品',
      vod_play_from:'糖心Vlog',
      vod_play_url:works.map(it=>cleanEp(it.title)+'$'+it.id).join('#')}]});
  }
  const d=await webDetailData(slugOf(id));
  return JSON.stringify({list:[{vod_id:'web:'+d.slug,vod_name:d.title,vod_pic:d.cover,
    vod_actor:d.actor||'',vod_content:d.desc||'',vod_tag:(d.tags||[]).join(','),
    vod_play_from:'网页线路',vod_play_url:'正片$web:'+d.slug}]});
}
async function search(wd,quick,pg){
  const page=Math.max(1,parseInt(pg,10)||1);
  const r=await searchWeb(str(wd),page,24);
  return JSON.stringify({page:page,pagecount:r.hasMore?page+1:page,limit:24,
    total:r.hasMore?page*24+1:(page-1)*24+r.items.length,list:r.items.map(toVod)});
}
async function play(flag,id,flags){
  const d=await webDetailData(slugOf(id));
  return JSON.stringify({parse:0,jx:0,url:d.playUrl,
    header:{Referer:(webBase||WEB_BASES[0])+'/','User-Agent':WEB_UA}});
}
const spider={init:init,home:home,homeVod:homeVod,category:category,detail:detail,search:search,play:play};
function __jsEvalReturn(){return spider}
export default spider;
