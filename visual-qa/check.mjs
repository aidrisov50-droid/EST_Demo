import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'
import fs from 'node:fs'
import http from 'node:http'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const server=http.createServer((req,res)=>{
  const path=req.url==='/'?'index.html':req.url.slice(1)
  if(!/^(index\.html|style\.css|header\.js|slider\.js|motion\.js|assets\/[\w.-]+)$/.test(path)||!fs.existsSync('../'+path)){
    res.writeHead(404).end()
    return
  }
  res.setHeader('Content-Type',({html:'text/html',css:'text/css',js:'application/javascript',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2'})[path.split('.').pop()])
  fs.createReadStream('../'+path).pipe(res)
})
server.listen(0,'127.0.0.1')
const browser=await chromium.launch({channel:'chrome',args:['--disable-lcd-text','--font-render-hinting=none']})
try {
const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1,reducedMotion:'reduce'})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('response',r=>{if(!r.ok())errors.push(r.url())})
page.on('requestfailed',r=>errors.push(r.url()))
const response=await page.goto('http://127.0.0.1:'+server.address().port)
const fonts=await page.evaluate(async()=>{
  await document.fonts.ready
  await Promise.all([...document.images].map(i=>i.decode()))
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  return [document.fonts.check('700 106px Manrope','Р•РЎРў'),document.fonts.check('500 24px Manrope','РўРµСЂРјРёРЅР°Р»'),...[...document.fonts].map(f=>f.status)]
})
const nodes=JSON.parse(fs.readFileSync('manifest.json')).nodes
const geometry=await page.evaluate(nodes=>{
  const positions={}
  return nodes.map(({id,parent,x,y,width,height})=>{
    const p=positions[parent]||[0,0]
    const target=positions[id]=[parent?x+p[0]:0,parent?y+p[1]:0,width,height]
    const el=document.querySelector('[data-n~="'+id+'"]')
    const r=el.getBoundingClientRect(),s=getComputedStyle(el)
    const actual=[r.x,r.y,r.width,r.height]
    const delta=actual.map((n,i)=>+(n-target[i]).toFixed(3))
    return {id,target,actual,delta,max:Math.max(...delta.map(Math.abs)),font:s.font,color:s.color,spacing:s.letterSpacing}
  })
},nodes)
fs.writeFileSync('geometry.json',JSON.stringify(geometry,null,2))
const actual=PNG.sync.read(await page.screenshot({fullPage:true,path:'actual.png',animations:'disabled',caret:'hide'}))
const ref=PNG.sync.read(fs.readFileSync('reference.png'))
const {width,height}=ref
if(width!==actual.width||height!==actual.height) throw Error(actual.width+'x'+actual.height)
const diff=new PNG({width,height}),overlay=new PNG({width,height})
const compare=includeAA=>pixelmatch(ref.data,actual.data,includeAA?null:diff.data,width,height,{threshold:.1,includeAA})
const pixels=compare(false),strict=compare(true)
const bands={}
for(let i=0;i<diff.data.length;i++){
  overlay.data[i]=(ref.data[i]+actual.data[i])/2
  if(i%4===0&&diff.data[i]===255&&!diff.data[i+1]&&!diff.data[i+2]){
    const band=Math.floor(i/4/width/100)*100
    bands[band]=(bands[band]||0)+1
  }
}
for(const [name,img] of Object.entries({diff,overlay}))fs.writeFileSync(name+'.png',PNG.sync.write(img))
const overflow={}
for(const width of [1920,1919,1440,1280,1024,940,768,390,320]){
  await page.setViewportSize({width,height:844})
  overflow[width]=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)

  if(width===390)await page.screenshot({path:'mobile.png',fullPage:true})
}
for(const [index,expected] of [[1,'02'],[0,'01'],[0,'03']]){
  await page.locator('button').nth(index).click()
  if(await page.locator('.count').innerText()!==expected)errors.push('slider')
}
const metrics={browser:browser.version(),viewport:[1920,1080],dpr:1,status:response.status(),errors,fonts,width,height,threshold:.1,pixels,ratio:pixels/(width*height),strict,bands,overflow,nodes:geometry.length,max:Math.max(...geometry.map(g=>g.max))}
console.log(metrics,geometry.filter(x=>x.max>1).map(x=>x.id+' '+x.delta.join(',')))
fs.writeFileSync('metrics.json',JSON.stringify(metrics,null,2))
} finally {await browser.close();server.close()}



