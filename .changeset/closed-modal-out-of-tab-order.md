---
"@cscfi/csc-ui": patch
"@cscfi/csc-ui-react": patch
---

A closed `c-modal`'s content is out of the Tab order and hidden from
assistive technology. Before it first opened, and again after it closed, Tab
reached the invisible controls inside it in every browser.
