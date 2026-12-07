const fs = require('fs');
const path = require('path');
const vm = require('vm');

const scriptSource = fs.readFileSync(
  path.resolve(__dirname, '../../../frontend/job-search.js'),
  'utf8'
);

const FILTER_DEBOUNCE_WAIT_MS = 300;

function createClassList(initialValue = '') {
  const classes = new Set(
    String(initialValue)
      .split(/\s+/)
      .map((value) => value.trim())
      .filter(Boolean)
  );

  return {
    add(...names) {
      names.filter(Boolean).forEach((name) => classes.add(name));
    },
    remove(...names) {
      names.filter(Boolean).forEach((name) => classes.delete(name));
    },
    toggle(name, force) {
      if (force === true) {
        classes.add(name);
        return true;
      }

      if (force === false) {
        classes.delete(name);
        return false;
      }

      if (classes.has(name)) {
        classes.delete(name);
        return false;
      }

      classes.add(name);
      return true;
    },
    contains(name) {
      return classes.has(name);
    },
    toString() {
      return Array.from(classes).join(' ');
    }
  };
}

class FakeElement {
  constructor(tagName, options = {}) {
    this.tagName = String(tagName || 'div').toUpperCase();
    this.id = options.id || '';
    this._className = options.className || '';
    this.classList = createClassList(this._className);
    this.attributes = { ...(options.attributes || {}) };
    this.children = [];
    this.listeners = {};
    this.textContent = options.textContent || '';
    this.value = options.value || '';
    this.disabled = Boolean(options.disabled);
    this.hidden = Boolean(options.hidden);
    this._innerHTML = options.innerHTML || '';
  }

  get className() {
    return this.classList.toString();
  }

  set className(value) {
    this._className = String(value || '');
    this.classList = createClassList(this._className);
  }

  get innerHTML() {
    return this._innerHTML;
  }

  set innerHTML(value) {
    this._innerHTML = String(value || '');
    this.children = [];
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);

    if (name === 'class') {
      this.className = value;
    }

    if (name === 'id') {
      this.id = String(value);
    }
  }

  getAttribute(name) {
    return this.attributes[name];
  }

  appendChild(child) {
    if (child && child.isFragment) {
      this.children.push(...child.children);
      return child;
    }

    this.children.push(child);
    return child;
  }

  addEventListener(type, handler) {
    if (!this.listeners[type]) {
      this.listeners[type] = [];
    }

    this.listeners[type].push(handler);
  }

  dispatchEvent(event) {
    const normalizedEvent = typeof event === 'string' ? { type: event } : event;
    const handlers = this.listeners[normalizedEvent.type] || [];

    handlers.forEach((handler) => handler({ ...normalizedEvent, target: this }));
  }

  querySelector(selector) {
    return findFirstMatch(this, selector);
  }

  querySelectorAll(selector) {
    return findAllMatches(this, selector);
  }
}

function matchesSelector(node, selector) {
  if (!node) {
    return false;
  }

  if (selector.startsWith('.')) {
    return node.classList && node.classList.contains(selector.slice(1));
  }

  const dataJobMatch = selector.match(/^\[data-job="([^"]+)"\]$/);
  if (dataJobMatch) {
    return node.attributes && node.attributes['data-job'] === dataJobMatch[1];
  }

  return false;
}

function findFirstMatch(node, selector) {
  if (matchesSelector(node, selector)) {
    return node;
  }

  for (const child of node.children || []) {
    const match = findFirstMatch(child, selector);
    if (match) {
      return match;
    }
  }

  return null;
}

function findAllMatches(node, selector, results = []) {
  if (matchesSelector(node, selector)) {
    results.push(node);
  }

  for (const child of node.children || []) {
    findAllMatches(child, selector, results);
  }

  return results;
}

function createFragment() {
  return {
    isFragment: true,
    children: [],
    appendChild(child) {
      this.children.push(child);
      return child;
    }
  };
}

function createCardClone() {
  const card = new FakeElement('article', { className: 'job-card' });
  const title = new FakeElement('h2', { className: 'job-title' });
  const company = new FakeElement('span', { attributes: { 'data-job': 'company' } });
  const location = new FakeElement('span', { attributes: { 'data-job': 'location' } });
  const salary = new FakeElement('span', { attributes: { 'data-job': 'salary' } });
  const saveButton = new FakeElement('button', { attributes: { 'data-job': 'save-button' } });

  card.children = [title, company, location, salary, saveButton];
  return card;
}

function createJobSearchEnvironment(jobData, options = {}) {
  const elements = new Map();
  const jobGrid = new FakeElement('section', { id: 'jobGrid' });
  const jobCardTemplate = {
    id: 'jobCardTemplate',
    content: {
      cloneNode() {
        return createCardClone();
      }
    }
  };
  const jobsStatus = new FakeElement('p', { id: 'jobsStatus' });
  const jobsCount = new FakeElement('p', { id: 'jobsCount' });
  const jobTypeFilter = new FakeElement('select', { id: 'jobTypeFilter' });
  const locationFilter = new FakeElement('input', { id: 'locationFilter' });
  const salaryMinFilter = new FakeElement('input', { id: 'salaryMinFilter' });
  const salaryMaxFilter = new FakeElement('input', { id: 'salaryMaxFilter' });

  [jobGrid, jobsStatus, jobsCount, jobTypeFilter, locationFilter, salaryMinFilter, salaryMaxFilter].forEach(
    (element) => elements.set(element.id, element)
  );
  elements.set('jobCardTemplate', jobCardTemplate);

  function applyFiltersFromUrl(urlValue) {
    const parsedUrl = new URL(urlValue);
    const params = parsedUrl.searchParams;
    const jobType = String(params.get('jobType') || '').trim().toLowerCase();
    const location = String(params.get('location') || '').trim().toLowerCase();
    const salaryMin = params.get('salaryMin') !== null ? Number(params.get('salaryMin')) : null;
    const salaryMax = params.get('salaryMax') !== null ? Number(params.get('salaryMax')) : null;

    return jobData.filter((job) => {
      const jobTypeValue = String(job.jobType || '').trim().toLowerCase();
      const locationValue = String(job.location || '').trim().toLowerCase();
      const min = Number(job.salaryMin);
      const max = Number(job.salaryMax);
      const hasMin = Number.isFinite(min);
      const hasMax = Number.isFinite(max);
      const rangeMin = hasMin ? min : max;
      const rangeMax = hasMax ? max : min;

      if (jobType && jobTypeValue !== jobType) {
        return false;
      }

      if (location && !locationValue.includes(location)) {
        return false;
      }

      if (salaryMin !== null && Number.isFinite(salaryMin) && rangeMax < salaryMin) {
        return false;
      }

      if (salaryMax !== null && Number.isFinite(salaryMax) && rangeMin > salaryMax) {
        return false;
      }

      return true;
    });
  }

  const defaultFetch = async (urlValue) => {
    const jobs = applyFiltersFromUrl(urlValue);

    return {
      ok: true,
      json: async () => ({
        jobs,
        pagination: {
          total: jobs.length,
          page: 1,
          pageSize: 100,
          totalPages: 1
        }
      })
    };
  };

  const fetchMock = jest.fn(options.fetchImpl || defaultFetch);

  const localStorageState = new Map();
  const localStorage = {
    getItem(key) {
      return localStorageState.has(key) ? localStorageState.get(key) : null;
    },
    setItem(key, value) {
      localStorageState.set(key, String(value));
    },
    removeItem(key) {
      localStorageState.delete(key);
    },
    clear() {
      localStorageState.clear();
    }
  };

  const document = {
    getElementById(id) {
      return elements.get(id) || null;
    },
    createElement(tagName) {
      return new FakeElement(tagName);
    },
    createDocumentFragment() {
      return createFragment();
    }
  };

  jobGrid.appendChild = function appendChild(child) {
    if (child && child.isFragment) {
      this.children = child.children.slice();
      return child;
    }

    this.children.push(child);
    return child;
  };

  jobGrid.innerHTML = '';
  jobTypeFilter.appendChild = function appendChild(child) {
    this.children.push(child);
    return child;
  };

  const window = {
    API_BASE_URL: 'http://localhost:3000',
    document,
    localStorage,
    location: { protocol: 'file:' },
    setTimeout,
    clearTimeout,
    console,
    URL,
    URLSearchParams,
    Promise,
    Date
  };

  window.window = window;

  const context = vm.createContext({
    window,
    document,
    localStorage,
    fetch: fetchMock,
    setTimeout,
    clearTimeout,
    console,
    URL,
    URLSearchParams,
    Promise,
    Date
  });

  vm.runInContext(scriptSource, context);

  return {
    fetchMock,
    jobGrid,
    jobsStatus,
    jobsCount,
    jobTypeFilter,
    locationFilter,
    salaryMinFilter,
    salaryMaxFilter,
    wait(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }
  };
}

function readRenderedCard(jobGrid, index = 0) {
  const card = jobGrid.children[index];
  if (!card) {
    return null;
  }

  return {
    title: card.querySelector('.job-title')?.textContent,
    company: card.querySelector('[data-job="company"]')?.textContent,
    location: card.querySelector('[data-job="location"]')?.textContent,
    salary: card.querySelector('[data-job="salary"]')?.textContent
  };
}

describe('job-search page integration-style behavior', () => {
  const baseJobs = [
    {
      id: 1,
      title: 'Frontend Developer',
      company: 'BrightApps',
      location: 'Vilnius',
      salaryMin: 2400,
      salaryMax: 3200,
      jobType: 'full-time',
      url: 'https://example.com/job/1',
      scrapedAt: '2026-04-03 10:00:00'
    },
    {
      id: 2,
      title: 'Backend Engineer',
      company: 'CloudForge',
      location: 'Kaunas',
      salaryMin: 1800,
      salaryMax: 2500,
      jobType: 'contract',
      url: 'https://example.com/job/2',
      scrapedAt: '2026-04-03 10:00:00'
    },
    {
      id: 3,
      title: 'QA Specialist',
      company: 'TestNest',
      location: 'Remote',
      salaryMin: 1900,
      salaryMax: 2600,
      jobType: 'full-time',
      url: 'https://example.com/job/3',
      scrapedAt: '2026-04-03 10:00:00'
    }
  ];

  test('loads jobs from the API and renders cards from the database-backed payload', async () => {
    const env = createJobSearchEnvironment(baseJobs);

    await env.wait(0);
    await env.wait(0);

    expect(env.fetchMock).toHaveBeenCalledTimes(1);
    expect(env.fetchMock.mock.calls[0][0]).toContain('/api/jobs');
    expect(env.fetchMock.mock.calls[0][0]).toContain('page=1');
    expect(env.fetchMock.mock.calls[0][0]).toContain('pageSize=100');
    expect(env.jobGrid.children).toHaveLength(3);
    expect(env.jobsCount.textContent).toBe('3 jobs found');

    expect(readRenderedCard(env.jobGrid)).toEqual({
      title: 'Frontend Developer',
      company: 'BrightApps',
      location: 'Vilnius',
      salary: '2400 - 3200 EUR / month'
    });
  });

  test('refetches and rerenders in real time when filters change', async () => {
    const env = createJobSearchEnvironment(baseJobs);

    await env.wait(0);
    await env.wait(0);

    env.jobTypeFilter.value = 'full-time';
    env.locationFilter.value = 'Vilnius';
    env.salaryMinFilter.value = '2000';
    env.salaryMaxFilter.value = '3500';

    env.jobTypeFilter.dispatchEvent('change');
    await env.wait(FILTER_DEBOUNCE_WAIT_MS + 50);
    await env.wait(0);
    await env.wait(0);

    expect(env.fetchMock).toHaveBeenCalledTimes(2);
    const requestUrl = new URL(env.fetchMock.mock.calls[1][0]);
    expect(requestUrl.searchParams.get('jobType')).toBe('full-time');
    expect(requestUrl.searchParams.get('location')).toBe('Vilnius');
    expect(requestUrl.searchParams.get('salaryMin')).toBe('2000');
    expect(requestUrl.searchParams.get('salaryMax')).toBe('3500');

    expect(env.jobGrid.children).toHaveLength(1);
    expect(env.jobsCount.textContent).toBe('1 jobs found');
    expect(readRenderedCard(env.jobGrid)).toEqual({
      title: 'Frontend Developer',
      company: 'BrightApps',
      location: 'Vilnius',
      salary: '2400 - 3200 EUR / month'
    });
  });

  test('shows validation error and skips refetch when salary range is invalid', async () => {
    const env = createJobSearchEnvironment(baseJobs);

    await env.wait(0);
    await env.wait(0);

    env.salaryMinFilter.value = '4000';
    env.salaryMaxFilter.value = '1000';
    env.salaryMinFilter.dispatchEvent('input');

    await env.wait(FILTER_DEBOUNCE_WAIT_MS + 50);
    await env.wait(0);

    expect(env.fetchMock).toHaveBeenCalledTimes(1);
    expect(env.jobsStatus.textContent).toBe('Minimum salary cannot be greater than maximum salary.');
    expect(env.jobsStatus.classList.contains('is-error')).toBe(true);
    expect(env.jobGrid.children).toHaveLength(0);
  });
});

function jsonResponse(body, ok = true) {
  return { ok, json: async () => body };
}

function pageOf(urlValue) {
  return Number(new URL(urlValue).searchParams.get('page'));
}

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flush(env) {
  for (let i = 0; i < 5; i += 1) {
    await env.wait(0);
  }
}

describe('loadJobs - characterization tests before refactoring', () => {
  const job = (id, location = 'Vilnius') => ({
    id,
    title: 'Job ' + id,
    company: 'Company ' + id,
    location,
    salaryMin: 1000,
    salaryMax: 2000,
    jobType: 'full-time'
  });

  test('fetches every page and concatenates jobs in page order', async () => {
    const pages = {
      1: { jobs: [job(1)], pagination: { totalPages: 3 } },
      2: { jobs: [job(2)], pagination: { totalPages: 3 } },
      3: { jobs: [job(3)], pagination: { totalPages: 3 } }
    };
    const env = createJobSearchEnvironment([], {
      fetchImpl: async (url) => jsonResponse(pages[pageOf(url)])
    });

    await flush(env);

    expect(env.fetchMock.mock.calls.map((call) => pageOf(call[0]))).toEqual([1, 2, 3]);
    expect(env.jobGrid.children.map((card) => card.querySelector('.job-title').textContent))
      .toEqual(['Job 1', 'Job 2', 'Job 3']);
    expect(env.jobsCount.textContent).toBe('3 jobs found');
  });

  test('skips a later page whose jobs field is not an array', async () => {
    const pages = {
      1: { jobs: [job(1)], pagination: { totalPages: 2 } },
      2: { jobs: null, pagination: { totalPages: 2 } }
    };
    const env = createJobSearchEnvironment([], {
      fetchImpl: async (url) => jsonResponse(pages[pageOf(url)])
    });

    await flush(env);

    expect(env.fetchMock).toHaveBeenCalledTimes(2);
    expect(env.jobsCount.textContent).toBe('1 jobs found');
  });

  test('requests only the first page when pagination is missing', async () => {
    const env = createJobSearchEnvironment([], {
      fetchImpl: async () => jsonResponse({ jobs: [job(1), job(2)] })
    });

    await flush(env);

    expect(env.fetchMock).toHaveBeenCalledTimes(1);
    expect(env.jobsCount.textContent).toBe('2 jobs found');
  });

  test('treats a non-array jobs field on the first page as no jobs', async () => {
    const env = createJobSearchEnvironment([], {
      fetchImpl: async () => jsonResponse({ jobs: 'oops', pagination: { totalPages: 1 } })
    });

    await flush(env);

    expect(env.jobGrid.children).toHaveLength(0);
    expect(env.jobsCount.textContent).toBe('0 jobs found');
    expect(env.jobsStatus.textContent).toBe('No jobs match current filters.');
  });

  test('drops jobs without a location', async () => {
    const env = createJobSearchEnvironment([], {
      fetchImpl: async () => jsonResponse({ jobs: [job(1), job(2, '   '), job(3, null)] })
    });

    await flush(env);

    expect(env.jobsCount.textContent).toBe('1 jobs found');
  });

  test('shows the API error message when the request fails', async () => {
    const env = createJobSearchEnvironment([], {
      fetchImpl: async () => jsonResponse({ error: 'Database unavailable' }, false)
    });

    await flush(env);

    expect(env.jobsStatus.textContent).toBe('Database unavailable');
    expect(env.jobsStatus.classList.contains('is-error')).toBe(true);
    expect(env.jobsStatus.classList.contains('is-loading')).toBe(false);
    expect(env.jobGrid.children).toHaveLength(0);
    expect(env.jobsCount.textContent).toBe('0 jobs found');
  });

  test('falls back to a generic message when the error has no message', async () => {
    const env = createJobSearchEnvironment([], {
      fetchImpl: async () => { throw new Error(''); }
    });

    await flush(env);

    expect(env.jobsStatus.textContent).toBe('Failed to load jobs.');
    expect(env.jobsStatus.classList.contains('is-error')).toBe(true);
  });

  test('ignores a slow successful response that arrives after a newer request', async () => {
    const slowFirst = createDeferred();
    let call = 0;
    const env = createJobSearchEnvironment([], {
      fetchImpl: async () => {
        call += 1;
        if (call === 1) {
          return slowFirst.promise;
        }
        return jsonResponse({ jobs: [job(2)] });
      }
    });

    env.locationFilter.value = 'Vilnius';
    env.locationFilter.dispatchEvent('input');
    await env.wait(FILTER_DEBOUNCE_WAIT_MS + 50);
    await flush(env);

    slowFirst.resolve(jsonResponse({ jobs: [job(1), job(3)] }));
    await flush(env);

    expect(env.jobsCount.textContent).toBe('1 jobs found');
    expect(env.jobGrid.children[0].querySelector('.job-title').textContent).toBe('Job 2');
  });

  test('ignores a slow error that arrives after a newer request', async () => {
    const slowFirst = createDeferred();
    let call = 0;
    const env = createJobSearchEnvironment([], {
      fetchImpl: async () => {
        call += 1;
        if (call === 1) {
          return slowFirst.promise;
        }
        return jsonResponse({ jobs: [job(2)] });
      }
    });

    env.locationFilter.value = 'Vilnius';
    env.locationFilter.dispatchEvent('input');
    await env.wait(FILTER_DEBOUNCE_WAIT_MS + 50);
    await flush(env);

    slowFirst.reject(new Error('Network down'));
    await flush(env);

    expect(env.jobsStatus.classList.contains('is-error')).toBe(false);
    expect(env.jobsCount.textContent).toBe('1 jobs found');
  });
});
