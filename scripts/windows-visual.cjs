const {spawn}=require("node:child_process");
const {createServer}=require("node:net");
const {mkdir,mkdtemp,writeFile}=require("node:fs/promises");
const {tmpdir}=require("node:os");
const path=require("node:path");
const {chromium}=require(process.env.DD27_SMOKE_DRIVER);
const {PNG}=require(path.join(path.dirname(process.env.DD27_SMOKE_DRIVER),"pngjs"));

const output=path.resolve("visual-proof");
const screenshotOptions={animations:"disabled",scale:"css"};
const timeout=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));

async function port(){
  const server=createServer();
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  const value=server.address().port;
  await new Promise(resolve=>server.close(resolve));
  return value;
}

async function textureVisible(page,selector,variable){
  const locator=page.locator(selector);
  await locator.waitFor();
  const asset=await locator.evaluate(async node=>{
    const background=getComputedStyle(node).backgroundImage;
    const match=background.match(/url\("([^"]+)"\)/);
    if(!match)return null;
    const url=new URL(match[1],location.href);
    const image=new Image();
    image.src=url.href;
    await image.decode();
    return {url:url.href,width:image.naturalWidth};
  });
  if(!asset||!asset.url.startsWith("file:")||asset.width<500)
    throw Error(`Missing packaged image for ${selector}: ${JSON.stringify(asset)}`);
  const normal=PNG.sync.read(await locator.screenshot(screenshotOptions));
  const override=await page.addStyleTag({content:`:root{${variable}:none !important}`});
  try {
    const flat=PNG.sync.read(await locator.screenshot(screenshotOptions));
    let changed=0,points=0;
    for(let y=3;y<normal.height-3;y+=3){
      for(let x=3;x<normal.width-3;x+=3){
        const at=(y*normal.width+x)*4;
        const distance=[0,1,2].reduce((sum,i)=>sum+Math.abs(normal.data[at+i]-flat.data[at+i]),0);
        points++;
        if(distance>34)changed++;
      }
    }
    if(changed/points<.24)throw Error(`${selector} image is visually obscured (${changed}/${points} pixels differ).`);
    console.log(`${selector}: ${Math.round(changed/points*100)}% of sampled pixels depend on the local photo.`);
  } finally { await override.evaluate(node=>node.remove()); }
}

async function realCareer(page,team,manager,expected){
  const open=page.getByRole("button",{name:"Yeni gerçek kariyer",exact:true});
  if(await open.count())await open.click();
  else await page.getByRole("button",{name:"Gerçek futbol kariyeri",exact:true}).click();
  await page.getByLabel("Teknik direktör adı",{exact:true}).fill(manager);
  await page.getByLabel("Ülke",{exact:true}).selectOption("TUR");
  await page.getByLabel("Lig / grup",{exact:true}).selectOption("TUR-SL");
  const club=page.getByLabel("Kulüp",{exact:true});
  const matching=club.locator("option").filter({hasText:team}).first();
  await matching.waitFor({state:"attached"});
  await club.selectOption(await matching.getAttribute("value"));
  await page.getByRole("button",{name:"Kariyeri başlat",exact:true}).click();
  await page.getByRole("heading",{name:manager,exact:true}).waitFor();
  const palette=await page.locator(".stadium-shell").evaluate(node=>{
    const style=getComputedStyle(node);
    return [style.getPropertyValue("--club-accent").trim(),style.getPropertyValue("--club-shade").trim()];
  });
  if(palette.join()!==expected.join())throw Error(`Wrong club palette for ${manager}: ${palette}`);
}

async function verify(){
  await mkdir(output,{recursive:true});
  const debugPort=await port();
  const profile=await mkdtemp(path.join(tmpdir(),"dd27-visual-profile-"));
  const launcher=spawn(path.resolve("release/DOKSAN-DAKIKA-2027.exe"),[
    `--remote-debugging-port=${debugPort}`,`--user-data-dir=${profile}`
  ],{stdio:"ignore",windowsHide:true});
  let browser,page,lastError;
  try{
    for(let n=0;n<45&&!browser;n++){
      try{
        const endpoint=`http://127.0.0.1:${debugPort}`;
        const version=await fetch(endpoint+"/json/version",{signal:AbortSignal.timeout(1000)});
        if(version.ok)browser=await chromium.connectOverCDP(endpoint,{timeout:3000});
      }catch(error){ lastError=error; }
      if(!browser)await timeout(1000);
    }
    if(!browser)throw Error(`The packaged EXE did not expose its renderer: ${lastError}`);
    const context=browser.contexts()[0];
    page=context.pages()[0]??await context.waitForEvent("page");
    await page.setViewportSize({width:1440,height:900});
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.getByRole("heading",{name:"Yeni kariyer",exact:true}).waitFor();
    if(!page.url().startsWith("file:"))throw Error(`Unexpected packaged page: ${page.url()}`);
    await page.locator("#dd27-splash").waitFor({state:"detached"});
    await page.locator(".dd27-brand-icon--welcome").waitFor();
    await page.screenshot({...screenshotOptions,path:path.join(output,"01-giris.png")});

    await realCareer(page,/Galatasaray/i,"Galatasaray menajeri",["#ffc72c","#a71930"]);
    await textureVisible(page,".stadium-hero","--stadium-photo");
    await page.screenshot({...screenshotOptions,path:path.join(output,"02-galatasaray.png")});
    await page.getByRole("button",{name:"Taktik",exact:true}).click();
    await textureVisible(page,".cyber-field","--turf-photo");
    await page.screenshot({...screenshotOptions,path:path.join(output,"03-taktik.png")});
    await page.getByRole("button",{name:"Maç Merkezi",exact:true}).click();
    await page.getByRole("button",{name:"Maçı başlat",exact:true}).click();
    const board=page.locator(".broadcast-board");
    await board.waitFor();
    const centered=await board.evaluate(node=>{
      const panel=node.closest(".live-score").getBoundingClientRect();
      const score=node.querySelector("strong").getBoundingClientRect();
      return Math.abs(panel.left+panel.width/2-score.left-score.width/2)<6&&node.getBoundingClientRect().width>panel.width*.7;
    });
    if(!centered)throw Error("The packaged scoreboard is not centered and expanded.");
    await page.locator(".broadcast-clock b").filter({hasText:/[1-9]\d*′/}).waitFor();
    await page.getByRole("button",{name:"Duraklat",exact:true}).click();
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({...screenshotOptions,path:path.join(output,"04-canli-skor.png")});
    if(await page.locator("[data-pitch-player]").count()!==22)throw Error("The pitch does not show 22 tracked footballers.");
    await page.setViewportSize({width:1280,height:720});
    const compact=await page.getByRole("button",{name:"Sonucu kaydet",exact:true}).boundingBox();
    if(!compact||compact.y+compact.height>720)throw Error("Desktop match controls require scrolling.");
    await page.screenshot({...screenshotOptions,path:path.join(output,"08-canli-mac-1280.png")});
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({...screenshotOptions,path:path.join(output,"09-canli-mac-mobil.png")});
    await page.setViewportSize({width:1440,height:900});
    page.once("dialog",dialog=>dialog.accept());
    await page.getByRole("button",{name:"Maçı bırak",exact:true}).click();

    await realCareer(page,/Fenerbahçe/i,"Fenerbahçe menajeri",["#ffe145","#11235b"]);
    await page.screenshot({...screenshotOptions,path:path.join(output,"05-fenerbahce.png")});
    await realCareer(page,/Beşiktaş/i,"Beşiktaş menajeri",["#f4f5f7","#161922"]);
    await page.screenshot({...screenshotOptions,path:path.join(output,"06-besiktas.png")});
    await page.setViewportSize({width:390,height:844});
    await textureVisible(page,".stadium-hero","--stadium-photo");
    const fits=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth);
    if(!fits)throw Error("The mobile dashboard overflows horizontally.");
    await page.screenshot({...screenshotOptions,path:path.join(output,"07-mobil.png")});
  } catch(error){
    if(page){
      await page.screenshot({...screenshotOptions,path:path.join(output,"hata.png"),timeout:3000}).catch(()=>{});
      await writeFile(path.join(output,"hata.txt"),String(error.stack??error));
    }
    throw error;
  } finally{
    if(browser)await browser.close().catch(()=>{});
    if(!launcher.killed)launcher.kill();
  }
}

verify().catch(error=>{console.error(error);process.exitCode=1;});
