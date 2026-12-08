const express = require('express');
const db = require('../db/database');

const router = express.Router();

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

function isProvided(value) {
  return value !== undefined && String(value).trim() !== '';
}

function parseOptionalNumber(value) {
  return isProvided(value) ? Number(value) : null;
}

function parseSalaryRange({ salaryMin, salaryMax }) {
  const min = parseOptionalNumber(salaryMin);
  const max = parseOptionalNumber(salaryMax);

  if (min !== null && !Number.isFinite(min)) {
    return { error: 'salaryMin turi būti skaičius' };
  }

  if (max !== null && !Number.isFinite(max)) {
    return { error: 'salaryMax turi būti skaičius' };
  }

  if (min !== null && max !== null && min > max) {
    return { error: 'salaryMin negali būti didesnis už salaryMax' };
  }

  return { min, max };
}

function parsePagination({ page, pageSize }) {
  const pageNum = isProvided(page) ? Number(page) : DEFAULT_PAGE;
  const pageSizeNum = isProvided(pageSize) ? Number(pageSize) : DEFAULT_PAGE_SIZE;

  if (!Number.isInteger(pageNum) || pageNum < 1) {
    return { error: 'page turi būti teigiamas sveikas skaičius' };
  }

  if (!Number.isInteger(pageSizeNum) || pageSizeNum < 1 || pageSizeNum > MAX_PAGE_SIZE) {
    return { error: 'pageSize turi būti sveikas skaičius nuo 1 iki 100' };
  }

  return { page: pageNum, pageSize: pageSizeNum, offset: (pageNum - 1) * pageSizeNum };
}

function buildJobFilter({ jobType, location }, salary) {
  const conditions = [];

  if (isProvided(jobType)) {
    conditions.push({ sql: "LOWER(COALESCE(job_type, '')) = LOWER(?)", param: String(jobType).trim() });
  }

  if (isProvided(location)) {
    conditions.push({ sql: "LOWER(COALESCE(address, '')) LIKE LOWER(?)", param: `%${String(location).trim()}%` });
  }

  if (salary.min !== null) {
    conditions.push({
      sql: '(COALESCE(salary_min, salary_max) IS NOT NULL AND COALESCE(salary_min, salary_max) >= ?)',
      param: salary.min,
    });
  }

  if (salary.max !== null) {
    conditions.push({
      sql: '(COALESCE(salary_max, salary_min) IS NOT NULL AND COALESCE(salary_max, salary_min) <= ?)',
      param: salary.max,
    });
  }

  return {
    whereClause: conditions.length > 0 ? ` WHERE ${conditions.map((c) => c.sql).join(' AND ')}` : '',
    params: conditions.map((c) => c.param),
  };
}

function countJobs(filter) {
  return db.prepare(`SELECT COUNT(*) as count FROM jobs${filter.whereClause}`).get(...filter.params).count;
}

function findJobsPage(filter, pagination) {
  return db.prepare(`
      SELECT
        id,
        title,
        company,
        address,
        lat,
        lng,
        salary_min,
        salary_max,
        job_type,
        url,
        scraped_at
      FROM jobs${filter.whereClause}
      ORDER BY datetime(scraped_at) DESC, id DESC
      LIMIT ? OFFSET ?
    `).all(...filter.params, pagination.pageSize, pagination.offset);
}

function toJob(row) {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.address,
    lat: row.lat,
    lng: row.lng,
    salaryMin: row.salary_min,
    salaryMax: row.salary_max,
    jobType: row.job_type,
    url: row.url,
    scrapedAt: row.scraped_at,
  };
}

router.get('/', (req, res) => {
  const salary = parseSalaryRange(req.query);
  if (salary.error) {
    return res.status(400).json({ error: salary.error });
  }

  const pagination = parsePagination(req.query);
  if (pagination.error) {
    return res.status(400).json({ error: pagination.error });
  }

  const filter = buildJobFilter(req.query, salary);
  const total = countJobs(filter);
  const rows = findJobsPage(filter, pagination);

  return res.status(200).json({
    jobs: rows.map(toJob),
    pagination: {
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(total / pagination.pageSize),
    },
  });
});

router.use((err, req, res, next) => {
  console.error(err);
  return res.status(500).json({ error: 'Serverio klaida' });
});

module.exports = router;
