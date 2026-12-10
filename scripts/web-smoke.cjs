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
  } finally {
    if(browser)await browser.close();
    server.close();
  }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
