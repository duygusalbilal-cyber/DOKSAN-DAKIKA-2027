const {createServer} = require("node:http");
const {readFile} = require("node:fs/promises");
const path = require("node:path");
const {chromium} = require(process.env.DD27_SMOKE_DRIVER);

const root = path.resolve("dist");
const types = {".js":"text/javascript", ".css":"text/css", ".html":"text/html",
  ".png":"image/png", ".jpg":"image/jpeg", ".ico":"image/x-icon", ".json":"application/json", ".webmanifest":"application/manifest+json", ".svg":"image/svg+xml"};

const server = createServer(async (request,response) => {
  const name = new URL(request.url,"http://localhost").pathname;
  const file = path.resolve(root, "."+(name==="/" ? "/index.html" : name));
  try {
    if (!file.startsWith(root+path.sep)) throw Error("Invalid path");
    const body = await readFile(file);
    response.writeHead(200, {"Content-Type":types[path.extname(file)]??"application/octet-stream"});
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});

async function verify(){
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  let browser;
  try {
    browser=await chromium.launch({channel:"chrome",headless:true});
    const context=await browser.newContext();
    // Sakatlıkta otomatik duraklatma bu akış testinde kapalı: rastgele bir sakatlık maçı beklemeye alır.
    await context.addInitScript(()=>{try{localStorage.setItem("dd27-auto-pause","off");}catch{}});
    const page=await context.newPage();
    const url=`http://127.0.0.1:${server.address().port}/`;
    await page.goto(url);
    const splash=page.locator("#dd27-splash");
    await splash.waitFor({state:"visible"});
    await splash.waitFor({state:"detached"});
    await page.getByRole("heading",{name:"Yeni kariyer"}).waitFor();
    await page.locator(".dd27-brand-icon--welcome").waitFor();
    const manifest=await page.evaluate(async()=>await (await fetch("./manifest.webmanifest")).json());
    for(const size of [192,512]){
      const icon=manifest.icons.find(item=>item.sizes===`${size}x${size}`);
      if(!icon)throw Error(`Missing ${size}px PWA icon.`);
      const dimensions=await page.evaluate(async src=>{
        const image=new Image();
        image.src=src;
        await image.decode();
        return [image.naturalWidth,image.naturalHeight];
      },icon.src);
      if(dimensions.some(dimension=>dimension!==size))throw Error("PWA icon dimensions do not match the manifest.");
    }
    await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
    await page.getByPlaceholder("Adınız ve soyadınız").fill("CI Teknik Direktörü");
    await page.getByRole("button",{name:"Kariyer oluştur"}).click();
    await page.getByRole("heading",{name:"CI Teknik Direktörü"}).waitFor();
    await page.locator("aside .dd27-brand-icon--menu").waitFor();
    const imageCache=await page.evaluate(async()=>{
      const cache=await caches.open((await caches.keys()).find(k=>k.startsWith("dd27-v")));
      const names=(await cache.keys()).map(request=>request.url);
      return ["stadium-night","stadium-turf"].every(name=>names.some(url=>url.includes(name)));
    });
    if(!imageCache)throw Error("The stadium and turf are missing from the offline cache.");
    await context.setOffline(true);
    await page.reload();
    await page.getByRole("heading",{name:"CI Teknik Direktörü"}).waitFor();
    await page.getByRole("button",{name:/^Devam/}).click();
    await page.getByText("Hafta 2",{exact:false}).first().waitFor();
    await page.getByRole("button",{name:"Yedekle",exact:true}).click();
    await page.getByText("Kariyer yedeği oluşturuldu.",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Kariyer kayıtları",exact:true}).click();
    // Otomatik yedekler de listelendiği için manuel yedeğin satırındaki düğme seçilir.
    await page.locator(".save-slot",{hasText:"Manuel yedek"}).getByRole("button",{name:"Yeni kayıt olarak geri yükle",exact:true}).click();
    await page.getByRole("heading",{name:"CI Teknik Direktörü"}).waitFor();
    await page.getByRole("button",{name:"Taktik",exact:true}).click();
    await page.getByRole("button",{name:"Otomatik ilk 11",exact:true}).click();
    await page.getByRole("button",{name:"Maç merkezi →",exact:true}).click();
    await page.getByRole("button",{name:"Maçı başlat",exact:true}).click();
    await page.getByRole("button",{name:/^Devam/}).waitFor();
    if(await page.getByRole("button",{name:/^Devam/}).isEnabled())throw Error("A live week can be played twice.");
    await page.getByLabel("Maç hızı").selectOption("100");
    await page.getByRole("button",{name:"İkinci yarıyı başlat",exact:true}).click();
    const finish=page.getByRole("button",{name:"Sonucu kaydet",exact:true});
    await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(button=>
      button.textContent==="Sonucu kaydet"&&!button.disabled));
    await page.waitForFunction(()=>Object.keys(localStorage).some(key=>key.startsWith("dd27-match:")));
    await page.reload();
    await finish.waitFor();
    await finish.click();
    await page.getByText("Hafta 3",{exact:false}).first().waitFor();

    const stale=await context.newPage();
    await stale.goto(url);
    await stale.getByText("Hafta 3",{exact:false}).first().waitFor();
    await page.getByRole("button",{name:"Kaydet",exact:true}).click();
    await page.getByText("Kariyer kaydedildi.",{exact:true}).waitFor();
    await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(button=>button.textContent==="Kaydet"&&!button.disabled));
    await stale.getByRole("button",{name:"Kaydet",exact:true}).click();
    await stale.getByText(/Kayıt başka bir oturumda güncellendi/).waitFor();
    await stale.close();

    await page.getByRole("button",{name:"Kariyer kayıtları",exact:true}).click();
    await page.getByRole("button",{name:"Yeni kariyer",exact:true}).click();
    await page.getByRole("button",{name:"Gerçek futbol kariyeri",exact:true}).click();
    await page.locator(".real-setup .dd27-brand-icon--career").waitFor();
    await page.getByLabel("Teknik direktör adı",{exact:true}).fill("CI Gerçek Kariyer");
    await page.getByLabel("Ülke",{exact:true}).selectOption("TUR");
    await page.getByLabel("Lig / grup",{exact:true}).selectOption("TUR-SL");
    const club=page.getByLabel("Kulüp",{exact:true});
    await club.selectOption({index:1});
    await page.getByRole("button",{name:"Kariyeri başlat",exact:true}).click();
    await page.getByRole("heading",{name:"CI Gerçek Kariyer",exact:true}).waitFor();
    await page.getByRole("button",{name:"Karşılaştırma",exact:true}).click();
    await page.getByRole("heading",{name:"Oyuncu karşılaştırma",exact:true}).waitFor();
    await page.getByRole("rowheader",{name:"Hızlanma",exact:true}).waitFor();
    await page.getByRole("rowheader",{name:"Potansiyel",exact:true}).waitFor();
    await page.getByRole("button",{name:"Maç Merkezi",exact:true}).click();
    await page.locator(".stadium-strip").getByText(/seyirci · Simülasyon/).waitFor();
    await page.getByRole("button",{name:"Veritabanı",exact:true}).click();
    await page.getByText(/Paket kapsamı [1-9]/).waitFor();

    const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
    await mobile.addInitScript(()=>{
      const open=IDBFactory.prototype.open;
      IDBFactory.prototype.open=function(name,...args){
        const request=open.call(this,name,...args);
        if(name!=="doksan-dakika-2027")return request;
        return new Proxy(request,{
          get(target,key){return Reflect.get(target,key,target);},
          set(target,key,value){
            if(key==="onsuccess"){
              window.releaseCareerLoad=()=>value.call(target);
              target.onsuccess=()=>{window.careerLoadOpened=true;};
              return true;
            }
            return Reflect.set(target,key,value,target);
          }
        });
      };
    });
    const mobilePage=await mobile.newPage();
    await mobilePage.goto(url);
    const mobileSplash=mobilePage.locator("#dd27-splash");
    await mobilePage.getByText("Kariyer kayıtları okunuyor…",{exact:true}).waitFor();
    await mobilePage.waitForFunction(()=>window.careerLoadOpened&&performance.now()>3000);
    if(!await mobileSplash.isVisible()||await mobileSplash.getAttribute("aria-busy")!=="true"){
      throw Error("The splash closed while the career store was still loading.");
    }
    const mobileWidth=await mobileSplash.evaluate(node=>node.getBoundingClientRect().width);
    if(mobileWidth!==390)throw Error("The splash does not fit the mobile viewport.");
    await mobilePage.evaluate(()=>window.releaseCareerLoad());
    await mobileSplash.waitFor({state:"detached"});
    await mobilePage.getByRole("heading",{name:"Yeni kariyer"}).waitFor();
    await mobile.close();
  } finally {
    if(browser)await browser.close();
    server.close();
  }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
