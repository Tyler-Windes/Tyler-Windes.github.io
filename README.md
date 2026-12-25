# Tyler Windes Portfolio

Seven cases cover Shopify checkout and availability, delivered records search, Jira readiness, API integration recovery, intake reporting, receiving by date and desktop media curation. They cover operated and delivered work, distinct local exercises and source-linked decisions.

## Build and verify

Use Node 24. The static build has no dependency installation step.

    npm run build
    npm run validate
    npm run validate:publication
    npm run preview

For the regression suite, supply isolated writable PORTFOLIO_TEST_ROOT, PORTFOLIO_FIXTURE_ROOT and PORTFOLIO_TEST_EVIDENCE directories. Set PORTFOLIO_BROWSER_EXECUTABLE to the supported local browser for rendered regressions.

    npm test

Read the canonical static files in src and their approved assets. Build output is dist. Browsers can use the cited static source records without scripting. Local interaction is provided on the search, receiving, storefront, delivered-search exercise and media case. The receiving and media exercises verify local source bytes before a decision or download. They alter no original files and write no inventory.

## Public résumé and evidence

The HTML public résumé is separate from private application materials. Print its semantic content as a one-page tagged Letter PDF. Normalize internal proof destinations to the canonical Portfolio URL before accepting the PDF and verify text and link parity. Keep original historical test fixtures and pinned exhibits retrievable. Add evidence for a new decision as a separate, accurately labeled worked example; keep original customer records, private media and account controls outside this tree.
