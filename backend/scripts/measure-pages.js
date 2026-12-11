const { chromium } = require("playwright-core");

async function measure() {
  const origin = new URL(process.argv[2] || "http://127.0.0.1:8186");
  if (origin.protocol !== "http:" || !["localhost","127.0.0.1"].includes(origin.hostname) || origin.username || origin.password) {
    throw Error("Choose a loopback test site");
  }
  const browser = await chromium.launch(process.env.BROWSER_BINARY ? {executablePath:process.env.BROWSER_BINARY} : {channel:"msedge"});
  try {
    for (const width of [1440,390]) {
      for (const path of ["/","/discover"]) {
        const page = await browser.newPage({viewport:{width,height:900}});
        await page.addInitScript(() => {
          const state = globalThis.pageTimings = {lcpMs:null,cls:0};
          let windowStart = -Infinity, previous = -Infinity, sum = 0;
          new PerformanceObserver(list => {
            for (const e of list.getEntries()) state.lcpMs = e.startTime;
          }).observe({type:"largest-contentful-paint",buffered:true});
          new PerformanceObserver(list => {
            for (const e of list.getEntries()) {
              if (e.hadRecentInput) continue;
              if (e.startTime-previous >= 1000 || e.startTime-windowStart >= 5000) {windowStart=e.startTime; sum=0;}
              previous=e.startTime; sum+=e.value; state.cls=Math.max(state.cls,sum);
            }
          }).observe({type:"layout-shift",buffered:true});
        });
        await page.goto(new URL(path,origin).href,{waitUntil:"networkidle"});
        await page.evaluate(() => globalThis.document.fonts.ready);
        console.log(JSON.stringify({width,path,...await page.evaluate(() => ({
          ...globalThis.pageTimings,loadMs:performance.getEntriesByType("navigation")[0].loadEventEnd
        }))}));
        await page.close();
      }
    }
  } finally {await browser.close();}
}
measure().catch(error=>{ console.error(error.message); process.exitCode=1; });
