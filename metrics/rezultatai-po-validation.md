# Metrikos: po-validation (2026-12-07 20:23)

ESLint 9.39.5, eslint-plugin-sonarjs, typhonjs-escomplex

## Failų lygmuo

| Failas | MI (0-171) | MI (0-100) | LLOC | Max CC | Max Cognitive | SonarJS radiniai |
|---|---|---|---|---|---|---|
| frontend/job-search.js | 95.93 | 56.10 | 406 | 13 | 15 | 0 |
| backend/validation/cv.js | 109.56 | 64.07 | 54 | 5 | 3 | 0 |
| backend/routes/cv.js | 74.24 | 43.41 | 214 | 14 | 11 | 0 |
| backend/routes/jobs.js | 71.30 | 41.70 | 128 | 29 | 24 | 0 |

## Funkcijos (CC >= 5 arba Cognitive >= 5)

| Vieta | Funkcija | CC | Cognitive |
|---|---|---|---|
| backend/routes/cv.js:34 | (arrow) | 11 | 8 |
| backend/routes/cv.js:79 | (arrow) | 14 | 11 |
| backend/routes/cv.js:130 | (arrow) | 5 | 4 |
| backend/routes/jobs.js:6 | (arrow) | 29 | 24 |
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
| frontend/job-search.js:423 | loadJobs | 13 | 15 |

## SonarJS radiniai

- frontend/job-search.js: nėra
- backend/validation/cv.js: nėra
- backend/routes/cv.js: nėra
- backend/routes/jobs.js: nėra
