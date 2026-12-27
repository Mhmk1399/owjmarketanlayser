// backend/kashano/services/kashanoService.js
const client = require('../client');
const config = require('../config');

class KashanoService {
  /**
   * Check user subscription / filing quota status
   */
  async checkFilingStatus() {
    try {
      const response = await client.get(config.api.endpoints.filingStatus);
      return response.data;
    } catch (error) {
      console.error('[KashanoService] checkFilingStatus failed:', error.message);
      throw error;
    }
  }

  /**
   * Fetch paginated list of leads
   * @param {number} offset - Pagination offset (e.g. 0, 50, 100)
   * @param {number} count - Page limit
   */
  async fetchLeadsList(offset = 0, count = 50) {
    try {
      const response = await client.get(config.api.endpoints.leads, {
        params: {
          sources: 'kashano,mine',
          archiveLabel: 'LABEL_ACTIVE',
          first: offset,
          count: count,
        },
      });
      return response.data;
    } catch (error) {
      console.error(`[KashanoService] fetchLeadsList failed at offset ${offset}:`, error.message);
      throw error;
    }
  }

  /**
   * Fetch full lead details (including decrypted/unmasked phone number)
   * @param {string} leadId - ID of the lead
   */
  async fetchLeadDetail(leadId) {
    try {
      const response = await client.get(config.api.endpoints.leadDetail(leadId), {
        headers: {
          'referer': `https://www.kashano.ir/leads/view/?kashano=1&index=1`,
        },
      });
      return response.data;
    } catch (error) {
      console.error(`[KashanoService] fetchLeadDetail failed for ID ${leadId}:`, error.message);
      throw error;
    }
  }
}

module.exports = new KashanoService();