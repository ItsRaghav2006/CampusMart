const baseTemplate = (title, content, buttonText, buttonLink) => {
return `

  <div style="font-family:Arial; background:#f4f6f8; padding:40px;">
    <div style="max-width:600px; margin:auto; background:white; padding:30px; border-radius:10px;">


  <h2 style="color:#4CAF50; text-align:center;">CampusMart</h2>

  <h3 style="text-align:center;">${title}</h3>

  ${content}

  ${
    buttonLink
      ? `<div style="text-align:center;">
           <a href="${buttonLink}"
              style="display:inline-block;
              margin-top:20px;
              background:#4CAF50;
              color:white;
              padding:12px 25px;
              text-decoration:none;
              border-radius:5px;">
              ${buttonText}
           </a>
         </div>`
      : ""
  }

  <p style="margin-top:30px; font-size:12px; color:gray; text-align:center;">
    © CampusMart Marketplace
  </p>

</div>
  </div>
  `;
};

const productApprovedTemplate = (productName) => {

const content = `     <p>Your product <b>${productName}</b> has been approved and is now visible to students.</p>
  `;

return baseTemplate(
"Product Approved 🎉",
content,
"View Products",
"http://localhost:5173/products"
);

};

const orderPlacedTemplate = ({
productName,
price,
condition,
image,
buyerName,
buyerEmail,
location,
orderId
}) => {

const content = `

  <p>Someone has ordered your product.</p>

  <div style="border:1px solid #eee;border-radius:8px;padding:15px;margin:20px 0;">


<img src="http://localhost:5000/${image}"
     style="width:120px;border-radius:8px;margin-bottom:10px;" />

<p><b>${productName}</b></p>
<p>Condition: ${condition}</p>
<p style="color:#4CAF50;"><b>₹${price}</b></p>
<p><b>Pickup Location:</b> ${location}</p>


  </div>

  <p><b>Order ID:</b> ${orderId}</p>

  <h4>Buyer Details</h4>
  <p>Name: ${buyerName}</p>
  <p>Email: ${buyerEmail}</p>

  <div style="background:#fafafa;padding:10px;border-radius:6px;margin-top:15px;">
    <p><b>Pickup Instructions</b></p>
    <p>Please contact the buyer to arrange pickup inside campus.</p>


<p><b>Suggested pickup locations:</b></p>
<ul>
  <li>College Library</li>
  <li>Main Canteen</li>
  <li>Hostel Gate</li>
</ul>

<p><b>Payment:</b> Buyer will pay during pickup (Cash / UPI).</p>

<p style="color:#888;"><b>Safety Note:</b> For safety, meet in public places inside campus.</p>


  </div>
  `;

return baseTemplate(
"New Order Received 📦",
content,
"Contact Buyer",
`mailto:${buyerEmail}`
);

};


const orderConfirmationTemplate = ({
productName,
price,
condition,
image,
sellerName,
sellerEmail,
location,
orderId
}) => {

const content = `

  <p>Your order has been placed successfully.</p>

  <div style="border:1px solid #eee;border-radius:8px;padding:15px;margin:20px 0;">


<img src="http://localhost:5000/${image}"
     style="width:120px;border-radius:8px;margin-bottom:10px;" />

<p><b>${productName}</b></p>
<p>Condition: ${condition}</p>
<p style="color:#4CAF50;"><b>₹${price}</b></p>
<p><b>Pickup Location:</b> ${location}</p>


  </div>

  <p><b>Order ID:</b> ${orderId}</p>

  <h4>Seller Details</h4>
  <p>Name: ${sellerName}</p>
  <p>Email: ${sellerEmail}</p>

  <div style="background:#fafafa;padding:10px;border-radius:6px;margin-top:15px;">
    <p><b>Pickup Instructions</b></p>
    <p>Please contact the seller to arrange pickup inside campus.</p>


<p><b>Suggested pickup locations:</b></p>
<ul>
  <li>College Library</li>
  <li>Main Canteen</li>
  <li>Hostel Gate</li>
</ul>

<p><b>Payment:</b> Pay the seller during pickup (Cash / UPI).</p>

<p style="color:#888;"><b>Safety Note:</b> For safety, meet in public places inside campus.</p>


  </div>
  `;

return baseTemplate(
"Order Confirmed 🎉",
content,
"Contact Seller",
`mailto:${sellerEmail}`
);

};


module.exports = {
productApprovedTemplate,
orderPlacedTemplate,
orderConfirmationTemplate
};
