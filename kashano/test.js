// backend/kashano/test.js
const kashanoService = require('./services/kashanoService');

async function runSmokeTest() {
  console.log('🧪 Starting Kashano Smoke Test...\n');

  try {
    console.log('1. Testing Filing Service Status Check:');
    const status = await kashanoService.checkFilingStatus();
    console.log('✔ Service Status Response:\n', JSON.stringify(status, null, 2));

    console.log('\n2. Testing Lead List Fetch (first=0, count=2):');
    const leads = await kashanoService.fetchLeadsList(0, 2);
    console.log(`✔ Received ${Array.isArray(leads) ? leads.length : 'OK'} items.`);
    
    const firstItem = Array.isArray(leads) ? leads[0] : (leads.leads?.[0] || leads.items?.[0]);
    if (firstItem) {
      const id = firstItem._id || firstItem.id;
      console.log(`\n3. Testing Lead Detail Fetch for ID: ${id}`);
      const detail = await kashanoService.fetchLeadDetail(id);
      console.log('✔ Lead Detail Response Sample:');
      console.log({
        id: detail._id || detail.id,
        phone: detail.phone || detail.mobile || detail.contact?.phone,
        title: detail.title || detail.heading,
      });
    }

    console.log('\n✅ All API tests passed successfully!');
  } catch (error) {
    console.error('\n❌ Test failed:', error.response?.data || error.message);
  }
}

runSmokeTest();