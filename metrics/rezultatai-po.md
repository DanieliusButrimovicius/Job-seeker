# Metrikos: po (2026-12-08 09:25)

ESLint 9.39.5, eslint-plugin-sonarjs, typhonjs-escomplex

## Failų lygmuo

| Failas | MI (0-171) | MI (0-100) | LLOC | Max CC | Max Cognitive | SonarJS radiniai |
|---|---|---|---|---|---|---|
| frontend/job-search.js | 99.49 | 58.18 | 423 | 9 | 7 | 0 |
| backend/validation/cv.js | 109.56 | 64.07 | 54 | 5 | 3 | 0 |
| backend/routes/cv.js | 102.35 | 59.85 | 149 | 3 | 2 | 0 |
| backend/routes/jobs.js | 98.30 | 57.48 | 151 | 8 | 6 | 0 |

## Funkcijos (CC >= 5 arba Cognitive >= 5)

| Vieta | Funkcija | CC | Cognitive |
|---|---|---|---|
| backend/routes/jobs.js:18 | parseSalaryRange | 8 | 6 |
| backend/routes/jobs.js:37 | parsePagination | 8 | 4 |
| backend/routes/jobs.js:52 | buildJobFilter | 6 | 5 |
| backend/validation/cv.js:12 | isValidEmail | 5 | 3 |
| backend/validation/cv.js:51 | validateOptionalTextOrList | 5 | 3 |
| frontend/job-search.js:1 | (anonymous) | 5 | 2 |
| frontend/job-search.js:50 | formatSalary | 5 | 4 |
| frontend/job-search.js:114 | buildJobsUrl | 5 | 4 |
| frontend/job-search.js:206 | saveJob | 6 | 3 |
| frontend/job-search.js:255 | buildPopupHtml | 5 | 2 |
| frontend/job-search.js:270 | getJobCoordinates | 7 | 6 |
| frontend/job-search.js:287 | updateMap | 9 | 7 |
| frontend/job-search.js:375 | (anonymous) | 8 | 5 |
| frontend/job-search.js:483 | loadJobs | 5 | 5 |

## SonarJS radiniai

- frontend/job-search.js: nėra
- backend/validation/cv.js: nėra
- backend/routes/cv.js: nėra
- backend/routes/jobs.js: nėra
