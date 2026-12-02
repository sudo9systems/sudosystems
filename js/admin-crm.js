// ==================== 4. ADMIN CRM CONSOLE (#/admin) ====================
    let selectedAdminLeadId = null;
    let currentLabelFilter = 'ALL';
    const ADMIN_USERNAME = 'admin';
    const ADMIN_PASSWORD_HASH = '19d8717903f44df1fa556c243c23309d32fa00368fd0fffa07c3915a3f5741f7';

    async function sha256Hex(text) {
      if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        const encoded = new TextEncoder().encode(text);
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
        return Array.from(new Uint8Array(hashBuffer))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      }
      return '';
    }

    function isAdminRouteRequested() {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      return path === '/admin' || path.endsWith('/admin') || hash === '#/admin' || hash === '#admin';
    }

    function navigateToAdmin(event) {
      if (event) event.preventDefault();
      window.location.hash = '#/admin';
      syncRouteView();
    }

    async function syncRouteView() {
      const adminView = document.getElementById('adminAppView');
      const publicView = document.getElementById('publicAppView');

      if (isAdminRouteRequested()) {
        publicView.classList.add('hidden');
        adminView.classList.remove('hidden');

        let authed = sessionStorage.getItem(ADMIN_AUTH_KEY) === 'true';
        if (supabaseClient) {
          const { data } = await supabaseClient.auth.getSession();
          authed = Boolean(data && data.session);
          if (authed) {
            sessionStorage.setItem(ADMIN_AUTH_KEY, 'true');
          } else {
            sessionStorage.removeItem(ADMIN_AUTH_KEY);
          }
        }

        const syncBadge = document.getElementById('adminSyncBadge');
        if (syncBadge) {
          syncBadge.textContent = supabaseClient ? 'Supabase Cloud' : 'Supabase Table Pending';
        }

        document.getElementById('adminLoginBox').classList.toggle('hidden', authed);
        document.getElementById('adminDashboardBox').classList.toggle('hidden', !authed);
        if (authed) {
          renderAdminDashboard();
          if (supabaseClient) {
            await syncLeadsFromCloud(false);
          }
        }
      } else {
        adminView.classList.add('hidden');
        publicView.classList.remove('hidden');
      }
    }

    function returnToPublicSite() {
      if (window.location.hash.toLowerCase().includes('admin')) {
        window.location.hash = '';
      } else if (window.location.pathname.toLowerCase().endsWith('/admin')) {
        window.history.pushState({}, '', '/');
      }
      syncRouteView();
    }

    async function handleAdminLogin(event) {
      event.preventDefault();
      const u = document.getElementById('adminUser').value.trim();
      const p = document.getElementById('adminPass').value;
      const errEl = document.getElementById('adminLoginError');

      if (supabaseClient) {
        const { error } = await supabaseClient.auth.signInWithPassword({
          email: u,
          password: p
        });
        if (error) {
          errEl.textContent = error.message || 'Invalid Supabase admin email or password.';
          errEl.classList.remove('hidden');
          return;
        }
        errEl.classList.add('hidden');
        sessionStorage.setItem(ADMIN_AUTH_KEY, 'true');
        document.getElementById('adminPass').value = '';
        await syncRouteView();
        return;
      }

      const saltedInput = `sudo-systems-kadapa:${p}`;
      const inputHash = await sha256Hex(saltedInput);

      if (u === ADMIN_USERNAME && inputHash === ADMIN_PASSWORD_HASH) {
        errEl.classList.add('hidden');
        sessionStorage.setItem(ADMIN_AUTH_KEY, 'true');
        document.getElementById('adminPass').value = '';
        syncRouteView();
      } else {
        errEl.textContent = 'Invalid admin credentials.';
        errEl.classList.remove('hidden');
      }
    }

    async function handleAdminLogout() {
      if (supabaseClient) {
        await supabaseClient.auth.signOut();
      }
      sessionStorage.removeItem(ADMIN_AUTH_KEY);
      document.getElementById('adminLoginForm').reset();
      syncRouteView();
    }

    function setAdminLabelFilter(filter) {
      currentLabelFilter = filter;
      document.querySelectorAll('.admin-filter-btn').forEach((btn) => {
        const active = btn.dataset.filter === filter;
        btn.classList.toggle('bg-slate-900', active);
        btn.classList.toggle('text-white', active);
        btn.classList.toggle('ring-2', active);
        btn.classList.toggle('ring-emerald-600', active);
      });
      renderAdminDashboard();
    }

    function getLabelBadgeClasses(label) {
      if (label === 'Hot') return 'bg-rose-50 text-rose-700 border border-rose-200';
      if (label === 'Warm') return 'bg-amber-50 text-amber-700 border border-amber-200';
      return 'bg-sky-50 text-sky-700 border border-sky-200';
    }

    async function updateLeadFieldInline(leadId, field, value) {
      const leads = getLeads();
      const idx = leads.findIndex((l) => l.id === leadId);
      if (idx === -1) return;
      leads[idx][field] = value;
      saveLeads(leads);
      if (supabaseClient) {
        await supabaseClient.from('leads').update({ [field]: value }).eq('id', leadId);
      }
      renderAdminDashboard();
      showToast(`Updated ${field === 'label' ? 'lead temp' : 'status'} to ${value}`);
    }

    function renderAdminDashboard() {
      const leads = getLeads();
      const hotCount = leads.filter((l) => l.label === 'Hot').length;
      const warmCount = leads.filter((l) => l.label === 'Warm').length;
      const coldCount = leads.filter((l) => l.label === 'Cold').length;
      const wonCount = leads.filter((l) => (l.status || 'New') === 'Won').length;

      document.getElementById('statTotalLeads').textContent = String(leads.length);
      const wonEl = document.getElementById('statWonDeals');
      if (wonEl) wonEl.textContent = `${wonCount} Won Deals`;
      document.getElementById('statHotWeek').textContent = String(hotCount);
      document.getElementById('statWarmLeads').textContent = String(warmCount);
      document.getElementById('statColdLeads').textContent = String(coldCount);

      const fAll = document.getElementById('filterBtnAll');
      const fHot = document.getElementById('filterBtnHot');
      const fWarm = document.getElementById('filterBtnWarm');
      const fCold = document.getElementById('filterBtnCold');
      if (fAll) fAll.textContent = `All (${leads.length})`;
      if (fHot) fHot.textContent = `🔥 Hot (${hotCount})`;
      if (fWarm) fWarm.textContent = `☀️ Warm (${warmCount})`;
      if (fCold) fCold.textContent = `❄️ Cold (${coldCount})`;

      const statusFilter = document.getElementById('adminStatusFilter')?.value || 'ALL';
      const q = (document.getElementById('adminSearchInput').value || '').trim().toLowerCase();
      const filtered = leads.filter((l) => {
        const labelOk = currentLabelFilter === 'ALL' || l.label === currentLabelFilter;
        const leadStatus = l.status || 'New';
        const statusOk = statusFilter === 'ALL' || leadStatus === statusFilter;
        const searchOk =
          !q ||
          (l.name || '').toLowerCase().includes(q) ||
          (l.phone || '').toLowerCase().includes(q) ||
          (l.service || '').toLowerCase().includes(q) ||
          (l.summary || '').toLowerCase().includes(q) ||
          (l.probe1 || '').toLowerCase().includes(q);
        return labelOk && statusOk && searchOk;
      });

      const tbody = document.getElementById('adminLeadsTableBody');
      const emptyEl = document.getElementById('adminEmptyState');
      tbody.innerHTML = '';

      if (filtered.length === 0) {
        emptyEl.classList.remove('hidden');
        return;
      }
      emptyEl.classList.add('hidden');

      filtered.forEach((lead) => {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-slate-50/80 transition-colors';

        const tempVal = lead.label || 'Warm';
        const statusVal = lead.status || 'New';
        const cleanDigits = (lead.phone || '').replace(/\D/g, '');
        const waTarget = cleanDigits.length >= 10
          ? (cleanDigits.startsWith('91') && cleanDigits.length >= 12 ? cleanDigits : `91${cleanDigits.slice(-10)}`)
          : SUDO_INFO.whatsappNumber;
        const waQuickMsg = buildFriendlyIndianEnglishWhatsapp(lead);
        const waHref = `https://wa.me/${waTarget}?text=${encodeURIComponent(waQuickMsg)}`;
        const telHref = cleanDigits ? `tel:+91${cleanDigits.slice(-10)}` : `tel:${SUDO_INFO.phone}`;

        tr.innerHTML = `
          <td class="py-4 px-4 whitespace-nowrap">
            <select aria-label="Lead Temperature" onchange="updateLeadFieldInline('${escapeHtml(lead.id)}', 'label', this.value)" class="px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer outline-none ${getLabelBadgeClasses(tempVal)}">
              <option value="Hot" ${tempVal === 'Hot' ? 'selected' : ''}>🔥 Hot</option>
              <option value="Warm" ${tempVal === 'Warm' ? 'selected' : ''}>☀️ Warm</option>
              <option value="Cold" ${tempVal === 'Cold' ? 'selected' : ''}>❄️ Cold</option>
            </select>
          </td>
          <td class="py-4 px-4 whitespace-nowrap">
            <select aria-label="Lead Pipeline Status" onchange="updateLeadFieldInline('${escapeHtml(lead.id)}', 'status', this.value)" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-800 cursor-pointer outline-none">
              <option value="New" ${statusVal === 'New' ? 'selected' : ''}>New</option>
              <option value="Contacted" ${statusVal === 'Contacted' ? 'selected' : ''}>Contacted</option>
              <option value="Quoted" ${statusVal === 'Quoted' ? 'selected' : ''}>Quoted</option>
              <option value="Won" ${statusVal === 'Won' ? 'selected' : ''}>Won</option>
              <option value="Lost" ${statusVal === 'Lost' ? 'selected' : ''}>Lost</option>
            </select>
          </td>
          <td class="py-4 px-4 whitespace-nowrap">
            <div class="font-extrabold text-slate-900">${escapeHtml(lead.name || '')}</div>
            <div class="text-xs font-mono-code text-slate-500 mt-0.5">${escapeHtml(lead.phone || '')}</div>
          </td>
          <td class="py-4 px-4">
            <div class="font-bold text-slate-900">${escapeHtml(lead.service || '')}</div>
            <div class="text-xs text-slate-500 mt-0.5">${escapeHtml(lead.timing || '')}</div>
          </td>
          <td class="py-4 px-4 text-xs font-medium text-slate-600 max-w-[8rem]">
            ${escapeHtml(lead.source || 'Ai Assistant')}
          </td>
          <td class="py-4 px-4 whitespace-nowrap">
            <div class="flex flex-col items-start gap-1.5">
              <div class="flex items-center gap-1.5">
                <a href="${telHref}" class="px-3 py-1 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white">Call</a>
                <a href="${waHref}" target="_blank" rel="noopener noreferrer" class="px-3 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white">WA</a>
              </div>
              <button type="button" onclick="openLeadDetailModal('${escapeHtml(lead.id)}')" class="px-3 py-1 rounded-lg text-xs font-bold bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 cursor-pointer">
                Manage
              </button>
            </div>
          </td>
        `;
        tbody.appendChild(tr);
      });
    }

    function openAddLeadModal() {
      const m = document.getElementById('addLeadModal');
      if (m) m.classList.remove('hidden');
    }

    function closeAddLeadModal() {
      const m = document.getElementById('addLeadModal');
      if (m) m.classList.add('hidden');
      document.getElementById('manualAddLeadForm')?.reset();
    }

    async function handleManualAddLeadSubmit(event) {
      event.preventDefault();
      const name = document.getElementById('newLeadName').value.trim();
      const rawPhone = document.getElementById('newLeadPhone').value.trim();
      const chk = normalizeAndValidatePhone(rawPhone);
      if (!chk.valid) {
        showToast(chk.reason);
        return;
      }
      const service = document.getElementById('newLeadService').value;
      const timing = document.getElementById('newLeadTiming').value;
      const label = document.getElementById('newLeadTemp').value;
      const status = document.getElementById('newLeadStatus').value;
      const notes = document.getElementById('newLeadNotes').value.trim();

      await addLead({
        id: 'LEAD-' + Math.floor(1000 + Math.random() * 9000),
        name,
        phone: chk.formatted,
        service,
        timing,
        probe1: notes,
        probe2: `Status: ${status}`,
        label,
        status,
        source: 'Manual CRM',
        createdAt: Date.now(),
        summary: `${name} (${chk.formatted}) added for ${service} during ${timing}.\nDetails: ${notes}`
      });

      closeAddLeadModal();
      renderAdminDashboard();
      showToast(`Added lead ${name} (${label})`);
    }

    function exportLeadsCsv() {
      const leads = getLeads();
      const headers = ['ID', 'Lead Temp', 'Status', 'Name', 'Phone', 'Service', 'Working Hours', 'Source', 'Summary', 'Created At'];
      const escapeCsv = (val) => `"${String(val || '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
      const rows = leads.map((l) => [
        l.id,
        l.label || 'Warm',
        l.status || 'New',
        l.name,
        l.phone,
        l.service,
        l.timing,
        l.source || 'Ai Assistant',
        l.summary,
        l.createdAt ? new Date(l.createdAt).toISOString() : ''
      ].map(escapeCsv).join(','));

      const csvContent = [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sudo-systems-leads-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Exported ${leads.length} leads to CSV`);
    }

    function openSupabaseSetupModal() {
      document.getElementById('supabaseSetupModal')?.classList.remove('hidden');
    }

    function closeSupabaseSetupModal() {
      document.getElementById('supabaseSetupModal')?.classList.add('hidden');
    }

    function copySupabaseSql() {
      const pre = document.getElementById('supabaseSqlSnippet');
      if (!pre) return;
      const ta = document.createElement('textarea');
      ta.value = pre.textContent;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Supabase SQL copied to clipboard');
    }

    function buildFriendlyIndianEnglishWhatsapp(lead) {
      const firstName = (lead.name || 'there').split(' ')[0];
      const issueNote = lead.probe1 && lead.probe1 !== 'No primary symptom captured'
        ? ` regarding "${lead.probe1}"`
        : '';
      const hoursNote = lead.timing ? ` during Working Hours (${lead.timing})` : ` during Working Hours (${SUDO_INFO.hours})`;

      return (
        `Namaste ${firstName} ji! Greetings from Sudo Systems, ${SUDO_INFO.address}.\n` +
        `Thank you for reaching out about ${lead.service || 'IT support'}${issueNote}${hoursNote}.\n` +
        `Our technician team is ready to assist you smoothly within our Working Hours (${SUDO_INFO.hours}) — please let us know what works best for you. Warm regards, Sudo Systems (${SUDO_INFO.phone} | ${SUDO_INFO.email}).`
      );
    }

    function openLeadDetailModal(leadId) {
      const lead = getLeads().find((item) => item.id === leadId);
      if (!lead) return;
      selectedAdminLeadId = lead.id;

      document.getElementById('detailLeadName').textContent = lead.name || 'Lead';
      const badge = document.getElementById('detailLeadBadge');
      badge.textContent = lead.label || 'Warm';
      badge.className = `px-2.5 py-0.5 rounded-full text-xs font-extrabold ${getLabelBadgeClasses(lead.label)}`;

      const createdText = lead.createdAt ? new Date(lead.createdAt).toLocaleString('en-IN') : '';
      document.getElementById('detailLeadMeta').textContent = `${lead.id} · ${lead.source || 'Ai Assistant'} · ${createdText}`;
      document.getElementById('detailLeadPhone').textContent = lead.phone || '-';
      document.getElementById('detailLeadService').textContent = lead.service || '-';
      document.getElementById('detailLeadTiming').textContent = lead.timing || '-';
      document.getElementById('detailLeadSummary').innerHTML = escapeHtml(lead.summary || '').replace(/\n/g, '<br>');

      const waMsg = buildFriendlyIndianEnglishWhatsapp(lead);
      const waTextarea = document.getElementById('detailWhatsappText');
      waTextarea.value = waMsg;

      const cleanPhone = (lead.phone || '').replace(/\D/g, '');
      const waTarget = cleanPhone.length >= 10
        ? (cleanPhone.startsWith('91') && cleanPhone.length >= 12 ? cleanPhone : `91${cleanPhone.slice(-10)}`)
        : SUDO_INFO.whatsappNumber;

      const waLink = document.getElementById('detailOpenWhatsappLink');
      waLink.href = `https://wa.me/${waTarget}?text=${encodeURIComponent(waMsg)}`;

      document.getElementById('copyStatusBadge').classList.add('hidden');
      document.getElementById('leadDetailModal').classList.remove('hidden');
    }

    function closeLeadDetailModal() {
      document.getElementById('leadDetailModal').classList.add('hidden');
      selectedAdminLeadId = null;
    }

    async function updateSelectedLeadLabel(newLabel) {
      if (!selectedAdminLeadId) return;
      const leads = getLeads();
      const idx = leads.findIndex((l) => l.id === selectedAdminLeadId);
      if (idx === -1) return;
      leads[idx].label = newLabel;
      saveLeads(leads);
      await updateLeadLabelInCloud(selectedAdminLeadId, newLabel);
      renderAdminDashboard();
      openLeadDetailModal(selectedAdminLeadId);
      showToast(`Label updated to ${newLabel}`);
    }

    function copyFollowUpMessage() {
      const textarea = document.getElementById('detailWhatsappText');
      textarea.select();
      try {
        document.execCommand('copy');
        document.getElementById('copyStatusBadge').classList.remove('hidden');
        showToast('WhatsApp follow-up copied');
      } catch (err) {
        console.error('Copy failed:', err);
      }
    }
