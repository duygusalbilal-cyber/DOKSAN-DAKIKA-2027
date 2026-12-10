const {createServer} = require("node:http");
const {readFile} = require("node:fs/promises");
const path = require("node:path");
const {chromium} = require(process.env.DD27_SMOKE_DRIVER);

const root = path.resolve("dist");
const types = {".js":"text/javascript", ".css":"text/css", ".html":"text/html",
  ".json":"application/json", ".webmanifest":"application/manifest+json", ".svg":"image/svg+xml"};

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
    const page=await context.newPage();
    const url=`http://127.0.0.1:${server.address().port}/`;
    await page.goto(url);
    await page.getByRole("heading",{name:"Yeni kariyer"}).waitFor();
    await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
    await page.getByPlaceholder("Adınız ve soyadınız").fill("CI Teknik Direktörü");
    await page.getByRole("button",{name:"Kariyer oluştur"}).click();
    await page.getByRole("heading",{name:"CI Teknik Direktörü"}).waitFor();
    await context.setOffline(true);
    await page.reload();
    await page.getByRole("heading",{name:"CI Teknik Direktörü"}).waitFor();
    await page.getByRole("button",{name:"Haftayı oyna"}).click();
    await page.getByText("Hafta 2",{exact:false}).first().waitFor();
    await page.getByRole("button",{name:"Yedekle",exact:true}).click();
    await page.getByText("Kariyer yedeği oluşturuldu.",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Kariyer kayıtları",exact:true}).click();
    await page.getByRole("button",{name:"Yeni kayıt olarak geri yükle",exact:true}).click();
    await page.getByRole("heading",{name:"CI Teknik Direktörü"}).waitFor();
    await page.getByRole("button",{name:"Taktik",exact:true}).click();
    await page.getByRole("button",{name:"Otomatik ilk 11",exact:true}).click();
    await page.getByRole("button",{name:"Maç merkezi →",exact:true}).click();
    await page.getByRole("button",{name:"Maçı başlat",exact:true}).click();
    await page.getByRole("button",{name:/Haftayı oyna/}).waitFor();
    if(await page.getByRole("button",{name:/Haftayı oyna/}).isEnabled())throw Error("A live week can be played twice.");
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
    await page.getByLabel("Teknik direktör adı",{exact:true}).fill("CI Gerçek Kariyer");
    await page.getByLabel("Ülke",{exact:true}).selectOption("TUR");
    await page.getByLabel("Lig / grup",{exact:true}).selectOption("TUR-SL");
    const club=page.getByLabel("Kulüp",{exact:true});
    await club.selectOption({index:1});
    await page.getByRole("button",{name:"Kariyeri başlat",exact:true}).click();
    await page.getByRole("heading",{name:"CI Gerçek Kariyer",exact:true}).waitFor();
    await page.getByRole("button",{name:"Veritabanı",exact:true}).click();
    await page.getByText(/Paket kapsamı [1-9]/).waitFor();
  } finally {
    if(browser)await browser.close();
    server.close();
  }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
