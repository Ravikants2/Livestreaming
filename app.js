'use strict';

const STORAGE_KEY = 'livestreaming-venue-onboarding-v1';
const STATUS_FIELDS = [
  'cctvStatus',
  'cmdbReceived',
  'icameraInstallation',
  'landscapeCompleted',
  'tcmLiveStatus',
  'ccmLiveStatus',
];

const elements = {
  addButton: document.querySelector('#add-venue-button'),
  cancelButton: document.querySelector('#cancel-dialog-button'),
  closeButton: document.querySelector('#close-dialog-button'),
  completeCount: document.querySelector('#complete-count'),
  deleteButton: document.querySelector('#delete-venue-button'),
  dialog: document.querySelector('#venue-dialog'),
  emptyAddButton: document.querySelector('#empty-add-button'),
  emptyDescription: document.querySelector('#empty-description'),
  emptyState: document.querySelector('#empty-state'),
  emptyTitle: document.querySelector('#empty-title'),
  exportButton: document.querySelector('#export-button'),
  form: document.querySelector('#venue-form'),
  formError: document.querySelector('#form-error'),
  notStartedCount: document.querySelector('#not-started-count'),
  progressCount: document.querySelector('#progress-count'),
  progressFilter: document.querySelector('#progress-filter'),
  resultCount: document.querySelector('#result-count'),
  searchInput: document.querySelector('#search-input'),
  totalCount: document.querySelector('#total-count'),
  toast: document.querySelector('#toast'),
  venueRows: document.querySelector('#venue-rows'),
  zoneFilter: document.querySelector('#zone-filter'),
};

let venues = loadVenues();
let activeCode = null;
let toastTimer;

function loadVenues() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) throw new Error('Saved venue data is not a list.');
    return parsed.filter((venue) => venue && typeof venue === 'object' && typeof venue.tcCode === 'string');
  } catch (error) {
    console.error('Unable to load venue records:', error);
    window.setTimeout(() => showToast('Saved data could not be read. Check browser storage.', true), 0);
    return [];
  }
}

function saveVenues(nextVenues) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextVenues));
    venues = nextVenues;
    render();
    return true;
  } catch (error) {
    console.error('Unable to save venue records:', error);
    showToast('Could not save your changes. Check that browser storage is available.', true);
    return false;
  }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function getCompletedFields(venue) {
  return STATUS_FIELDS.filter((field) => venue[field] === 'Yes' || venue[field] === 'No').length;
}

function getProgressType(venue) {
  const completed = getCompletedFields(venue);
  if (completed === STATUS_FIELDS.length) return 'complete';
  return completed === 0 ? 'not-started' : 'in-progress';
}

function getVisibleVenues() {
  const query = elements.searchInput.value.trim().toLocaleLowerCase();
  const zone = elements.zoneFilter.value;
  const progress = elements.progressFilter.value;
  return venues.filter((venue) => {
    const searchable = [venue.tcCode, venue.testCenterName, venue.city, venue.state]
      .some((value) => String(value || '').toLocaleLowerCase().includes(query));
    return searchable
      && (!zone || venue.zone === zone)
      && (!progress || getProgressType(venue) === progress);
  }).sort((a, b) => String(a.tcCode).localeCompare(String(b.tcCode), undefined, { numeric: true, sensitivity: 'base' }));
}

function renderSummary() {
  const completed = venues.filter((venue) => getProgressType(venue) === 'complete').length;
  const notStarted = venues.filter((venue) => getProgressType(venue) === 'not-started').length;
  elements.totalCount.textContent = String(venues.length);
  elements.completeCount.textContent = String(completed);
  elements.progressCount.textContent = String(venues.length - completed - notStarted);
  elements.notStartedCount.textContent = String(notStarted);
}

function renderZoneFilter() {
  const selectedZone = elements.zoneFilter.value;
  const zones = [...new Set(venues.map((venue) => venue.zone).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  elements.zoneFilter.innerHTML = '<option value="">All zones</option>'
    + zones.map((zone) => `<option value="${escapeHtml(zone)}">${escapeHtml(zone)}</option>`).join('');
  if (zones.includes(selectedZone)) elements.zoneFilter.value = selectedZone;
}

function renderRows() {
  const visible = getVisibleVenues();
  elements.resultCount.textContent = `${visible.length} ${visible.length === 1 ? 'venue' : 'venues'}`;
  elements.venueRows.innerHTML = visible.map((venue) => {
    const done = getCompletedFields(venue);
    const percentage = Math.round((done / STATUS_FIELDS.length) * 100);
    const progressType = getProgressType(venue);
    const label = progressType === 'complete'
      ? 'Fully updated'
      : progressType === 'not-started'
        ? 'Not started'
        : 'In progress';
    const location = [venue.zone, venue.state, venue.city].filter(Boolean).join(' · ');
    return `<tr>
      <td><span class="venue-name" title="${escapeHtml(venue.testCenterName)}">${escapeHtml(venue.testCenterName || 'Unnamed venue')}</span><span class="venue-subtitle">${escapeHtml(venue.city || '')}${venue.state ? `, ${escapeHtml(venue.state)}` : ''}</span></td>
      <td><span class="code-pill">${escapeHtml(venue.tcCode)}</span></td>
      <td class="location-cell">${escapeHtml(location || '—')}</td>
      <td>${escapeHtml(venue.tcType || '—')}</td>
      <td><div class="progress-wrap">
        <div class="progress-top"><span>${label}</span><strong>${done}/${STATUS_FIELDS.length}</strong></div>
        <div class="progress-track" role="progressbar" aria-label="${escapeHtml(label)}" aria-valuemin="0" aria-valuemax="${STATUS_FIELDS.length}" aria-valuenow="${done}">
          <div class="progress-fill ${progressType === 'not-started' ? 'none' : progressType === 'in-progress' ? 'partial' : ''}" style="width:${percentage}%"></div>
        </div>
      </div></td>
      <td><button class="table-action" type="button" data-edit-code="${escapeHtml(venue.tcCode)}" aria-label="Edit ${escapeHtml(venue.testCenterName || venue.tcCode)}">Edit</button></td>
    </tr>`;
  }).join('');

  const noVenues = venues.length === 0;
  const noMatches = !noVenues && visible.length === 0;
  elements.emptyState.classList.toggle('visible', noVenues || noMatches);
  elements.emptyTitle.textContent = noVenues ? 'No venues added yet' : 'No matching venues';
  elements.emptyDescription.textContent = noVenues
    ? 'Add a test center to start tracking its onboarding status.'
    : 'Try a different search or update your filters.';
  elements.emptyAddButton.hidden = !noVenues;
  document.querySelector('.table-scroll table').hidden = noVenues || noMatches;
}

function render() {
  renderSummary();
  renderZoneFilter();
  renderRows();
}

function showToast(message, isError = false) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.toggle('error', isError);
  elements.toast.classList.add('visible');
  toastTimer = window.setTimeout(() => elements.toast.classList.remove('visible'), 3200);
}

function openVenueDialog(venue = null) {
  activeCode = venue ? venue.tcCode : null;
  elements.form.reset();
  elements.formError.hidden = true;
  elements.formError.textContent = '';
  elements.form.elements.tcCode.readOnly = Boolean(venue);
  elements.form.elements.tcCode.setAttribute('aria-readonly', String(Boolean(venue)));
  document.querySelector('#dialog-title').textContent = venue ? 'Edit venue' : 'Add a venue';
  elements.deleteButton.hidden = !venue;

  if (venue) {
    for (const [field, value] of Object.entries(venue)) {
      if (elements.form.elements[field]) elements.form.elements[field].value = value ?? '';
    }
  }

  elements.dialog.showModal();
  elements.form.elements[venue ? 'cctvStatus' : 'zone'].focus();
}

function closeVenueDialog() {
  elements.dialog.close();
  activeCode = null;
}

function getFormVenue() {
  const values = new FormData(elements.form);
  const venue = {};
  for (const key of [
    'zone', 'state', 'city', 'tcType', 'tcCode', 'testCenterName',
    ...STATUS_FIELDS, 'cameraCount', 'remarks',
  ]) {
    const value = String(values.get(key) || '').trim();
    venue[key] = key === 'cameraCount' && value !== '' ? Number(value) : value;
  }
  venue.tcCode = venue.tcCode.trim();
  return venue;
}

function showFormError(message) {
  elements.formError.textContent = message;
  elements.formError.hidden = false;
}

function handleSubmit(event) {
  event.preventDefault();
  const venue = getFormVenue();
  if (!venue.zone || !venue.state || !venue.city || !venue.tcCode || !venue.testCenterName) {
    showFormError('Complete the required venue details before saving.');
    return;
  }
  if (venue.cameraCount !== '' && (!Number.isInteger(venue.cameraCount) || venue.cameraCount < 0)) {
    showFormError('Camera Count must be a whole number greater than or equal to zero.');
    return;
  }
  const normalizedCode = venue.tcCode.toLocaleLowerCase();
  const duplicate = venues.some((item) => item.tcCode.toLocaleLowerCase() === normalizedCode
    && item.tcCode.toLocaleLowerCase() !== String(activeCode || '').toLocaleLowerCase());
  if (duplicate) {
    showFormError('That TC Code is already in use. Each venue must have a unique TC Code.');
    elements.form.elements.tcCode.focus();
    return;
  }

  const isEditing = Boolean(activeCode);
  const nextVenues = isEditing
    ? venues.map((item) => item.tcCode === activeCode ? venue : item)
    : [...venues, venue];
  if (saveVenues(nextVenues)) {
    closeVenueDialog();
    showToast(isEditing ? 'Venue updated.' : 'Venue added.');
  }
}

function deleteActiveVenue() {
  if (!activeCode) return;
  const venue = venues.find((item) => item.tcCode === activeCode);
  const confirmed = window.confirm(`Delete ${venue?.testCenterName || activeCode} (${activeCode})? This cannot be undone.`);
  if (!confirmed) return;
  if (saveVenues(venues.filter((item) => item.tcCode !== activeCode))) {
    closeVenueDialog();
    showToast('Venue deleted.');
  }
}

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function exportCsv() {
  if (venues.length === 0) {
    showToast('Add a venue before exporting a CSV.', true);
    return;
  }
  const columns = [
    ['Zone', 'zone'], ['State', 'state'], ['City', 'city'], ['TC Type', 'tcType'],
    ['TC Code', 'tcCode'], ['Test Center Name', 'testCenterName'], ['CCTV Status', 'cctvStatus'],
    ['Camera Count', 'cameraCount'], ['CMDB Received', 'cmdbReceived'],
    ['iCamera Installation', 'icameraInstallation'], ['Landscape Completed', 'landscapeCompleted'],
    ['TCM Live Status', 'tcmLiveStatus'], ['CCM Live Status', 'ccmLiveStatus'], ['Remarks', 'remarks'],
  ];
  const content = [
    columns.map(([label]) => csvCell(label)).join(','),
    ...venues.map((venue) => columns.map(([, key]) => csvCell(venue[key])).join(',')),
  ].join('\r\n');
  const blob = new Blob(['\ufeff', content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'venue-onboarding.csv';
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast('CSV export downloaded.');
}

elements.addButton.addEventListener('click', () => openVenueDialog());
elements.emptyAddButton.addEventListener('click', () => openVenueDialog());
elements.cancelButton.addEventListener('click', closeVenueDialog);
elements.closeButton.addEventListener('click', closeVenueDialog);
elements.deleteButton.addEventListener('click', deleteActiveVenue);
elements.exportButton.addEventListener('click', exportCsv);
elements.form.addEventListener('submit', handleSubmit);
elements.searchInput.addEventListener('input', renderRows);
elements.zoneFilter.addEventListener('change', renderRows);
elements.progressFilter.addEventListener('change', renderRows);
elements.venueRows.addEventListener('click', (event) => {
  const button = event.target.closest('[data-edit-code]');
  if (!button) return;
  const venue = venues.find((item) => item.tcCode === button.dataset.editCode);
  if (venue) openVenueDialog(venue);
});
elements.dialog.addEventListener('click', (event) => {
  if (event.target === elements.dialog) closeVenueDialog();
});
elements.dialog.addEventListener('close', () => {
  activeCode = null;
});

render();
