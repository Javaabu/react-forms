---
"@javaabu/forms": major
---

Use Inertia’s Form component for submission. Replace the useForm instance prop with the Inertia router. Adapter Form slots now wrap content inside the form element.

The Onu adapter and auth forms now pass validation and processing state directly to display components. React-forms manages invalid-field focus and marks the owning form busy during submission.
