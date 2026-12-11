const assert = require("node:assert/strict");

async function login(browser, ui, account, password) {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(15000);
  page.on("dialog", dialog => dialog.accept());
  await page.goto(ui + "/login");
  await page.getByLabel("Email Address").fill(account.email);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Login",exact:true}).click();
  await page.waitForURL(ui + "/");
  return page;
}

async function sellerAndAdmin({browser, ui, fixtures, password, png}) {
  const seller = await login(browser,ui,fixtures.seller,password);
  await seller.goto(ui + "/profile");
  await seller.getByLabel("Phone Number").fill("+91 9876543210");
  await seller.getByLabel("Current Password",{exact:false}).fill("simulated autofill");
  await seller.getByLabel("Profile Picture").setInputFiles({name:"portrait.png",mimeType:"image/png",buffer:png});
  await seller.evaluate(()=>{
    const send = globalThis.XMLHttpRequest.prototype.send;
    globalThis.XMLHttpRequest.prototype.send = function(body) {
      if (body instanceof FormData) globalThis.submittedProfileFields = [...body.keys()];
      return send.call(this,body);
    };
  });
  const [profile] = await Promise.all([seller.waitForResponse(r=>r.url().endsWith("/auth/profile") && r.request().method()==="PUT"),seller.getByRole("button",{name:"Update Profile"}).click()]);
  assert.equal(profile.status(),200);
  assert.deepEqual(await seller.evaluate(()=>globalThis.submittedProfileFields.sort()),["phone","profile_image"]);
  await seller.reload();
  assert.equal(await seller.getByLabel("Phone Number").inputValue(),"+91 9876543210");
  await seller.getByRole("button",{name:"Remove profile picture"}).click();
  await seller.getByText("Profile picture removed.",{exact:true}).waitFor();
  await seller.goto(ui + "/admin");
  await seller.getByText(/access restricted/i).first().waitFor();
  await seller.goto(ui + "/add-product");
  await seller.getByLabel("Product Name").fill("Browser seller notebook");
  await seller.getByLabel(/Price/).first().fill("160");
  await seller.getByLabel("Category",{exact:true}).selectOption(fixtures.category.id);
  await seller.getByLabel("Description",{exact:true}).fill("Unused lecture notebook for pickup.");
  await seller.getByLabel("Meeting Location",{exact:true}).selectOption("Library Entrance");
  await seller.getByLabel("Product image",{exact:true}).setInputFiles({name:"notebook.png",mimeType:"image/png",buffer:png});
  await seller.getByRole("button",{name:"Submit Product"}).click();
  await seller.getByText("Product submitted for approval!",{exact:true}).waitFor();
  const admin = await login(browser,ui,fixtures.admin,password);
  await admin.goto(ui + "/intelligence#trust");
  await admin.getByRole("button",{name:"Load reviews"}).click();
  await admin.getByText(/No reviews on this page|reviewed|pending/i).first().waitFor();
  await admin.close();
  return seller;
}

async function negotiation(page, seller, ui, listing) {
  await page.getByRole("button",{name:"Save listing"}).click();
  await page.getByRole("button",{name:"Saved",exact:true}).waitFor();
  await page.getByRole("link",{name:"Wishlist",exact:true}).first().click();
  await page.getByRole("link",{name:listing.product_name}).first().click();
  await page.getByRole("button",{name:"Make an offer"}).click();
  await page.waitForURL(/commerce\?thread=/);
  await seller.goto(page.url());
  await seller.getByLabel("Message",{exact:true}).waitFor();
  await page.getByLabel("Message",{exact:true}).fill("Could we meet after class?");
  await page.getByRole("button",{name:"Send",exact:true}).click();
  await page.getByRole("log").getByText(/Could we meet after class/).waitFor();
  await page.getByLabel(/Offer or counteroffer/).fill("75");
  await page.getByRole("button",{name:"Submit offer"}).click();
  await page.locator(".offer-card").getByText(/₹75\s+·\s+open/).waitFor();
  await seller.getByRole("log").getByText(/Could we meet after class/).waitFor();
  await seller.getByRole("button",{name:"accept",exact:true}).waitFor();
  await seller.reload();
  await seller.getByRole("log").getByText(/Could we meet after class/).waitFor();
  await seller.getByLabel(/Offer or counteroffer/).fill("80");
  await seller.getByRole("button",{name:"counter",exact:true}).click();
  await page.getByRole("button",{name:"accept",exact:true}).click();
  await seller.locator(".offer-card").getByText(/₹80\s+·\s+accepted/).waitFor();
  await page.goto(ui + "/product/" + listing.id);
  await page.getByRole("button",{name:"Saved",exact:true}).click();
  await page.getByRole("button",{name:"Save listing"}).waitFor();
}

async function completeHandover({page,seller,ui,id,location}) {
  const url = ui + "/commerce?order=" + id;
  await page.goto(url);
  await page.getByLabel("Public handover location").selectOption(location);
  const when = await page.evaluate(() => {
    const d = new Date(Date.now()+3600000);
    return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
  });
  await page.getByLabel("Local handover time").fill(when);
  await page.getByRole("button",{name:"Propose schedule"}).click();
  await page.getByText(/buyer .* proposed/).waitFor();
  await seller.goto(url);
  await seller.getByRole("button",{name:"Accept time"}).click();
  await seller.getByRole("button",{name:"Ready for handover"}).click();
  await seller.getByRole("button",{name:"I received payment"}).click();
  await seller.getByText(/SellerConfirmed/).waitFor();
  await page.reload();
  await page.getByRole("button",{name:"I paid the seller"}).click();
  await page.getByRole("button",{name:"Request handover code"}).click();
  const code = await page.locator("output").textContent();
  await seller.reload();
  await seller.getByLabel(/handover code/).fill(code);
  await seller.getByRole("button",{name:"Verify handover"}).click();
  await seller.getByText(/seller .* Completed/).waitFor();
  await page.reload();
  await page.getByLabel("Review",{exact:true}).fill("Picked up as agreed.");
  const [response] = await Promise.all([page.waitForResponse(r=>r.url().includes("/market/reviews/") && r.request().method()==="POST"),page.getByRole("button",{name:"Publish review"}).click()]);
  assert.equal(response.status(),201);
}

async function registration(browser,ui,password) {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(ui + "/register");
  await page.getByLabel("Full Name").fill("Browser Student");
  await page.getByLabel(/Campus affiliation/).fill("Library campus");
  await page.getByLabel("Email Address").fill("browser-registration@outlook.com");
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Register",exact:true}).click();
  await page.getByRole("button",{name:"Login",exact:true}).waitFor();
  await page.close();
}

async function mockDelivery({page,ui,listing,config,request}) {
  const { createHmac } = require("node:crypto");
  const sign = (key,value) => createHmac("sha256",key).update(value).digest("hex");
  await page.exposeFunction("captureFixture",async (order,amount) => {
    const payment = "pay_browser_fixture";
    const body = {event:"payment.captured",payload:{payment:{entity:{id:payment,order_id:order,amount,currency:"INR",status:"captured"}}}};
    const headers = {"x-razorpay-event-id":"browser-fixture","x-razorpay-signature":sign(config.RAZORPAY_WEBHOOK_SECRET,JSON.stringify(body))};
    assert.equal((await request("/api/payments/webhook",{method:"POST",headers,body})).status,204);
    return {razorpay_order_id:order,razorpay_payment_id:payment,razorpay_signature:sign(config.RAZORPAY_KEY_SECRET,order+"|"+payment)};
  });
  await page.route("https://checkout.razorpay.com/v1/checkout.js",route=>route.fulfill({
    contentType:"application/javascript",
    body:"window.Razorpay = class { constructor(options){this.options=options} async open(){this.options.handler(await window.captureFixture(this.options.order_id,this.options.amount))} };"
  }));
  await page.goto(ui + "/product/"+listing.id);
  await page.getByLabel("Handover method").selectOption("delivery");
  await page.getByRole("button",{name:"Buy Now"}).click();
  const card = page.getByRole("group").filter({hasText:listing.product_name});
  await card.getByRole("button",{name:"Razorpay test checkout"}).click();
  await card.getByText(/razorpay .* Paid/i).waitFor();
}

module.exports = { login, registration, mockDelivery, negotiation, sellerAndAdmin, completeHandover };
