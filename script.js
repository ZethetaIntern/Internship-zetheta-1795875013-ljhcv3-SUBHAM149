
"use strict";

/* =========================================================
   LOAN APPLICATION FORM
   Frontend demo only — no real loan approval or verification.
   ========================================================= */

const form = document.getElementById("loanApplicationForm");

if (!form) {
  console.error("Loan application form not found.");
}

/* -------------------- ELEMENTS -------------------- */

const steps = [...document.querySelectorAll(".form-step")];
const indicators = [...document.querySelectorAll("[data-step]")];

const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");

const backBtn = document.getElementById("backBtn");
const nextBtn = document.getElementById("nextBtn");
const saveBtn = document.getElementById("saveBtn");
const resumeBtn = document.getElementById("resumeBtn");

const submitBtn = form?.querySelector('[type="submit"]');

const STORAGE_KEY = "loan_application_demo_v1";

let currentStep = 0;
let signatureCaptured = false;
let panVerified = false;
let aadhaarVerified = false;

const uploadedDocuments = {};
const compressedFiles = {};

/* -------------------- HELPERS -------------------- */

function getValue(id) {
  return document.getElementById(id)?.value?.trim() || "";
}

function getElement(id) {
  return document.getElementById(id);
}

function setText(id, text) {
  const element = getElement(id);
  if (element) element.textContent = text;
}

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);
}

function selectedLoanType() {
  return document.querySelector('input[name="loanType"]:checked')?.value || "";
}

function selectedEmploymentType() {
  return getValue("employmentType").toLowerCase();
}

function showMessage(message, type = "error") {
  let messageBox = getElement("formMessage");

  if (!messageBox) {
    messageBox = document.createElement("div");
    messageBox.id = "formMessage";
    messageBox.className = "form-message";
    form?.prepend(messageBox);
  }

  messageBox.textContent = message;
  messageBox.className = `form-message ${type}`;
  messageBox.setAttribute("role", "status");
}

function clearMessage() {
  const messageBox = getElement("formMessage");
  if (messageBox) {
    messageBox.textContent = "";
    messageBox.className = "form-message";
  }
}

function showFieldError(input, message) {
  if (!input) return;

  input.classList.add("invalid");
  input.setAttribute("aria-invalid", "true");

  let error = input.parentElement?.querySelector(".field-error");

  if (!error) {
    error = document.createElement("small");
    error.className = "field-error";
    input.parentElement?.appendChild(error);
  }

  error.textContent = message;
}

function clearFieldError(input) {
  if (!input) return;

  input.classList.remove("invalid");
  input.removeAttribute("aria-invalid");

  const error = input.parentElement?.querySelector(".field-error");
  if (error) error.remove();
}

function isVisible(element) {
  if (!element) return false;

  return !element.closest("[hidden]") &&
    element.offsetParent !== null;
}

function setRequired(id, required) {
  const element = getElement(id);
  if (element) element.required = required;
}

function setSectionVisible(id, visible) {
  const section = getElement(id);
  if (!section) return;

  section.hidden = !visible;

  section.querySelectorAll("input, select, textarea").forEach(input => {
    input.disabled = !visible;

    if (!visible) {
      clearFieldError(input);
    }
  });
}

/* -------------------- STEP NAVIGATION -------------------- */

function showStep(stepIndex) {
  currentStep = Math.max(0, Math.min(stepIndex, steps.length - 1));

  steps.forEach((step, index) => {
    step.classList.toggle("active", index === currentStep);
    step.hidden = index !== currentStep;
  });

  indicators.forEach(indicator => {
    const index = Number(indicator.dataset.step);

    indicator.classList.toggle("active", index === currentStep);
    indicator.classList.toggle("completed", index < currentStep);
  });

  const progress = ((currentStep + 1) / steps.length) * 100;

  if (progressBar) {
    progressBar.style.width = `${progress}%`;
    progressBar.setAttribute("aria-valuenow", String(Math.round(progress)));
  }

  if (progressText) {
    progressText.textContent =
      `Step ${currentStep + 1} of ${steps.length}`;
  }

  if (backBtn) {
    backBtn.disabled = currentStep === 0;
  }

  if (nextBtn) {
    nextBtn.hidden = currentStep === steps.length - 1;
  }

  if (submitBtn) {
    submitBtn.hidden = currentStep !== steps.length - 1;
  }

  clearMessage();
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (currentStep === 7) {
    generateReviewSummary();
  }

  if (currentStep === 8) {
    generatePreapprovalSummary();
  }
}

function validateCurrentStep() {
  const step = steps[currentStep];
  if (!step) return true;

  let valid = true;
  let firstInvalid = null;

  const inputs = [
    ...step.querySelectorAll("input, select, textarea")
  ];

  inputs.forEach(input => {
    if (input.disabled || !isVisible(input)) return;

    clearFieldError(input);

    if (input.type === "radio") {
      const group = inputs.filter(
        item => item.type === "radio" && item.name === input.name
      );

      if (group.some(item => item.checked)) {
        return;
      }

      if (input.required && !group.some(item => item.checked)) {
        valid = false;
        firstInvalid ||= input;
      }

      return;
    }

    if (input.type === "checkbox") {
      if (input.required && !input.checked) {
        valid = false;
        firstInvalid ||= input;
        showFieldError(input, "Please check this box to continue.");
      }

      return;
    }

    if (input.type === "file") {
      return;
    }

    if (input.required && !input.value.trim()) {
      valid = false;
      firstInvalid ||= input;
      showFieldError(input, "This field is required.");
      return;
    }

    if (input.value.trim() && !input.checkValidity()) {
      valid = false;
      firstInvalid ||= input;
      showFieldError(input, input.validationMessage);
    }
  });

  if (currentStep === 1) {
    const dob = getValue("dateOfBirth");

    if (dob && !isAdult(dob)) {
      valid = false;
      const input = getElement("dateOfBirth");
      firstInvalid ||= input;
      showFieldError(input, "Applicant must be at least 18 years old.");
    }
  }

  if (currentStep === 2) {
    if (!getValue("sameAddress")) {
      const permanentRequired = [
        "permanentAddress",
        "permanentCity",
        "permanentState",
        "permanentPincode"
      ];

      permanentRequired.forEach(id => {
        const input = getElement(id);

        if (input && !input.disabled && !input.value.trim()) {
          valid = false;
          firstInvalid ||= input;
          showFieldError(input, "This field is required.");
        }
      });
    }
  }

  if (currentStep === 3) {
    if (!panVerified) {
      valid = false;
      showMessage("Please complete the PAN demo verification.");
    }

    if (!aadhaarVerified) {
      valid = false;
      showMessage("Please complete the Aadhaar demo verification.");
    }
  }

  if (currentStep === 4) {
    const employment = selectedEmploymentType();

    if (employment === "salaried" && !getValue("employerName")) {
      valid = false;
      showFieldError(getElement("employerName"), "Employer name is required.");
    }

    if (
      (employment === "self-employed" || selectedLoanType() === "business") &&
      !getValue("businessName")
    ) {
      valid = false;
      showFieldError(getElement("businessName"), "Business name is required.");
    }
  }

  if (currentStep === 5) {
    const amount = Number(getValue("loanAmount"));
    const income = Number(getValue("monthlyIncome"));

    if (amount <= 0) {
      valid = false;
      showFieldError(getElement("loanAmount"), "Enter a valid loan amount.");
    }

    if (income <= 0) {
      valid = false;
      showFieldError(getElement("monthlyIncome"), "Enter your monthly income.");
    }

    if (selectedLoanType() === "home") {
      const propertyValue = Number(getValue("propertyValue"));

      if (propertyValue <= 0) {
        valid = false;
        showFieldError(
          getElement("propertyValue"),
          "Enter the property value."
        );
      }

      if (amount > propertyValue) {
        valid = false;
        showFieldError(
          getElement("loanAmount"),
          "Home loan amount cannot exceed the property value in this demo."
        );
      }
    }

    if (selectedLoanType() === "business") {
      if (!getValue("businessPurpose")) {
        valid = false;
        showFieldError(
          getElement("businessPurpose"),
          "Please describe your business loan purpose."
        );
      }
    }
  }

  if (currentStep === 6) {
    if (!hasRequiredDocuments()) {
      valid = false;
      showMessage("Please upload all required documents.");
    }
  }

  if (!valid && firstInvalid) {
    firstInvalid.focus();
  }

  return valid;
}

function isAdult(dateString) {
  const birthDate = new Date(dateString);
  if (Number.isNaN(birthDate.getTime())) return false;

  const today = new Date();

  let age = today.getFullYear() - birthDate.getFullYear();

  const monthDifference = today.getMonth() - birthDate.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birthDate.getDate())
  ) {
    age--;
  }

  return age >= 18;
}

nextBtn?.addEventListener("click", () => {
  if (!validateCurrentStep()) return;

  if (currentStep < steps.length - 1) {
    showStep(currentStep + 1);
  }
});

backBtn?.addEventListener("click", () => {
  if (currentStep > 0) {
    showStep(currentStep - 1);
  }
});

/* -------------------- CONDITIONAL LOAN FIELDS -------------------- */

function updateLoanTypeFields() {
  const type = selectedLoanType();

  setSectionVisible("homeLoanSection", type === "home");
  setSectionVisible("businessLoanSection", type === "business");

  setRequired("propertyValue", type === "home");
  setRequired("propertyAddress", type === "home");

  setRequired("businessPurpose", type === "business");
  setRequired("businessName", type === "business");

  setSectionVisible("homeDocumentSection", type === "home");
  setSectionVisible("businessDocumentSection", type === "business");

  updateLoanPurposeOptions();
  calculateEMI();
  generatePreapprovalSummary();
}

function updateLoanPurposeOptions() {
  const purpose = getElement("loanPurpose");
  if (!purpose) return;

  const type = selectedLoanType();

  const options = {
    personal: [
      ["", "Select loan purpose"],
      ["medical", "Medical expenses"],
      ["education", "Education"],
      ["wedding", "Wedding"],
      ["travel", "Travel"],
      ["debt-consolidation", "Debt consolidation"],
      ["other", "Other"]
    ],
    home: [
      ["", "Select loan purpose"],
      ["purchase", "Purchase a property"],
      ["construction", "Home construction"],
      ["renovation", "Home renovation"],
      ["plot", "Purchase a plot"]
    ],
    business: [
      ["", "Select loan purpose"],
      ["working-capital", "Working capital"],
      ["equipment", "Equipment purchase"],
      ["expansion", "Business expansion"],
      ["inventory", "Inventory"],
      ["other", "Other"]
    ]
  };

  const previousValue = purpose.value;
  const list = options[type] || options.personal;

  purpose.innerHTML = "";

  list.forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    purpose.appendChild(option);
  });

  if (list.some(option => option[0] === previousValue)) {
    purpose.value = previousValue;
  }
}

document.querySelectorAll('input[name="loanType"]').forEach(input => {
  input.addEventListener("change", updateLoanTypeFields);
});

/* -------------------- ADDRESS SECTION -------------------- */

const sameAddress = getElement("sameAddress");

function updateAddressFields() {
  const same = Boolean(sameAddress?.checked);

  setSectionVisible("permanentAddressSection", !same);

  if (same) {
    const mappings = [
      ["currentAddress", "permanentAddress"],
      ["currentCity", "permanentCity"],
      ["currentState", "permanentState"],
      ["currentPincode", "permanentPincode"]
    ];

    mappings.forEach(([currentId, permanentId]) => {
      const current = getElement(currentId);
      const permanent = getElement(permanentId);

      if (current && permanent) {
        permanent.value = current.value;
      }
    });
  }
}

sameAddress?.addEventListener("change", updateAddressFields);

[
  "currentAddress",
  "currentCity",
  "currentState",
  "currentPincode"
].forEach(id => {
  getElement(id)?.addEventListener("input", () => {
    if (sameAddress?.checked) {
      updateAddressFields();
    }
  });
});

/* -------------------- EMPLOYMENT FIELDS -------------------- */

function updateEmploymentFields() {
  const employment = selectedEmploymentType();

  setSectionVisible(
    "employerGroup",
    employment === "salaried"
  );

  setSectionVisible(
    "businessIncomeSection",
    employment === "self-employed" || selectedLoanType() === "business"
  );

  setRequired("employerName", employment === "salaried");
  setRequired(
    "businessName",
    employment === "self-employed" || selectedLoanType() === "business"
  );
}

getElement("employmentType")?.addEventListener(
  "change",
  updateEmploymentFields
);

/* -------------------- EMI CALCULATOR -------------------- */

function calculateEMI() {
  const amount = Number(getValue("loanAmount"));
  const annualRate = Number(getValue("interestRate"));
  const years = Number(getValue("loanTenure"));

  const monthlyRate = annualRate / 12 / 100;
  const months = years * 12;

  let emi = 0;

  if (amount > 0 && months > 0) {
    if (monthlyRate === 0) {
      emi = amount / months;
    } else {
      const factor = Math.pow(1 + monthlyRate, months);

      emi = amount * monthlyRate * factor / (factor - 1);
    }
  }

  setText("emiAmount", formatCurrency(emi));

  return emi;
}

["loanAmount", "loanTenure", "interestRate"].forEach(id => {
  getElement(id)?.addEventListener("input", () => {
    calculateEMI();
    generatePreapprovalSummary();
  });
});


/* -------------------- PAN / AADHAAR DEMO -------------------- */

function normalizePAN(value) {
  return value.replace(/\s/g, "").toUpperCase();
}

function normalizeAadhaar(value) {
  return value.replace(/\D/g, "");
}

// PAN input
getElement("panNumber")?.addEventListener("input", event => {
  event.target.value = normalizePAN(event.target.value);

  panVerified = false;
  setText("panVerificationStatus", "Not verified");
});

// Aadhaar input
getElement("aadhaarNumber")?.addEventListener("input", event => {
  event.target.value = normalizeAadhaar(event.target.value);

  aadhaarVerified = false;
  setText("aadhaarVerificationStatus", "Not verified");
});

// Verify PAN
getElement("verifyPanBtn")?.addEventListener("click", () => {
  const pan = normalizePAN(getValue("panNumber"));
  const pattern = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

  if (!pattern.test(pan)) {
    panVerified = false;
    setText("panVerificationStatus", "Invalid PAN format");
    showMessage("Enter a valid demo PAN format.");
    return;
  }

  panVerified = true;
  setText("panVerificationStatus", "Demo verified");
  showMessage("PAN demo verification successful.", "success");
});

// Simulate Aadhaar verification
getElement("verifyAadhaarBtn")?.addEventListener("click", () => {
  const aadhaar = normalizeAadhaar(getValue("aadhaarNumber"));

  if (!/^\d{12}$/.test(aadhaar)) {
    aadhaarVerified = false;
    setText("aadhaarVerificationStatus", "Invalid Aadhaar format");
    showMessage("Enter 12 digits for demo verification.");
    return;
  }

  aadhaarVerified = true;
  setText("aadhaarVerificationStatus", "Demo verified");
  showMessage("Aadhaar demo verification successful.", "success");
});

/* -------------------- DOCUMENT UPLOADS -------------------- */

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const IMAGE_MAX_SIZE = 1600;
const IMAGE_QUALITY = 0.78;

function getDocumentInputIds() {
  const ids = [
    "identityDocument",
    "incomeDocument",
    "addressDocument"
  ];

  if (selectedLoanType() === "home") {
    ids.push("propertyDocument");
  }

  if (selectedLoanType() === "business") {
    ids.push("businessDocument");
  }

  return ids;
}

function hasRequiredDocuments() {
  return getDocumentInputIds().every(id => {
    const input = getElement(id);

    if (!input) return true;

    return Boolean(
      uploadedDocuments[id] ||
      (input.files && input.files.length > 0)
    );
  });
}

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read file."));

    reader.readAsDataURL(file);
  });
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      const scale = Math.min(
        1,
        IMAGE_MAX_SIZE / Math.max(image.width, image.height)
      );

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);

      const context = canvas.getContext("2d");

      if (!context) {
        reject(new Error("Image compression is not supported."));
        return;
      }

      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        blob => {
          if (!blob) {
            reject(new Error("Could not compress image."));
            return;
          }

          resolve(blob);
        },
        "image/jpeg",
        IMAGE_QUALITY
      );
    };

    image.onerror = () => reject(new Error("Invalid image file."));

    fileToDataURL(file)
      .then(dataURL => {
        image.src = dataURL;
      })
      .catch(reject);
  });
}

function createDocumentPreview(input, file, preview) {
  if (!preview) return;

  preview.innerHTML = "";

  const card = document.createElement("div");
  card.className = "document-preview";

  const name = document.createElement("p");
  name.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB)`;

  card.appendChild(name);

  if (file.type.startsWith("image/")) {
    const image = document.createElement("img");
    image.alt = "Uploaded document preview";
    image.style.maxWidth = "180px";
    image.style.maxHeight = "180px";

    const objectURL = URL.createObjectURL(
      compressedFiles[input.id] || file
    );

    image.src = objectURL;

    image.addEventListener("load", () => {
      URL.revokeObjectURL(objectURL);
    }, { once: true });

    card.appendChild(image);
  } else if (file.type === "application/pdf") {
    const pdfLabel = document.createElement("p");
    pdfLabel.textContent = "PDF document selected";
    card.appendChild(pdfLabel);
  }

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.textContent = "Remove file";

  removeButton.addEventListener("click", () => {
    input.value = "";
    delete uploadedDocuments[input.id];
    delete compressedFiles[input.id];
    preview.innerHTML = "";
    showMessage("Document removed.", "success");
  });

  card.appendChild(removeButton);
  preview.appendChild(card);
}

async function handleDocumentUpload(input) {
  const file = input.files?.[0];
  const preview = getElement(`${input.id}Preview`);

  if (!file) return;

  if (file.size > MAX_FILE_SIZE) {
    input.value = "";
    showMessage("File must be smaller than 8 MB.");
    return;
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "application/pdf"
  ];

  if (!allowedTypes.includes(file.type)) {
    input.value = "";
    showMessage("Upload JPG, PNG, or PDF files only.");
    return;
  }

  try {
    let processedFile = file;

    if (file.type.startsWith("image/")) {
      processedFile = await compressImage(file);
    }

    compressedFiles[input.id] = processedFile;
    uploadedDocuments[input.id] = {
      name: file.name,
      type: file.type,
      size: processedFile.size
    };

    createDocumentPreview(input, file, preview);

    showMessage("Document added successfully.", "success");
  } catch (error) {
    console.error(error);
    showMessage("Could not process this document.");
  }
}

document.querySelectorAll('input[type="file"]').forEach(input => {
  input.addEventListener("change", () => {
    handleDocumentUpload(input);
  });
});

/* -------------------- REVIEW SUMMARY -------------------- */

function addReviewItem(container, label, value) {
  const item = document.createElement("div");
  item.className = "review-item";

  const labelElement = document.createElement("strong");
  labelElement.textContent = label;

  const valueElement = document.createElement("span");
  valueElement.textContent = value || "Not provided";

  item.append(labelElement, valueElement);
  container.appendChild(item);
}

function generateReviewSummary() {
  const container = getElement("reviewSummary");
  if (!container) return;

  container.innerHTML = "";

  addReviewItem(container, "Loan type", selectedLoanType());
  addReviewItem(container, "Loan purpose", getValue("loanPurpose"));
  addReviewItem(container, "Applicant", getValue("fullName"));
  addReviewItem(container, "Email", getValue("email"));
  addReviewItem(container, "Mobile", getValue("mobile"));
  addReviewItem(container, "City", getValue("currentCity"));
  addReviewItem(container, "State", getValue("currentState"));
  addReviewItem(container, "Monthly income", formatCurrency(getValue("monthlyIncome")));
  addReviewItem(container, "Loan amount", formatCurrency(getValue("loanAmount")));
  addReviewItem(container, "Loan tenure", `${getValue("loanTenure")} years`);
  addReviewItem(container, "Estimated EMI", formatCurrency(calculateEMI()));
  addReviewItem(
    container,
    "Documents",
    Object.keys(uploadedDocuments).length
      ? `${Object.keys(uploadedDocuments).length} document(s) uploaded`
      : "No documents uploaded"
  );
}

/* -------------------- SIGNATURE PAD -------------------- */

const signatureCanvas = getElement("signatureCanvas");
const signatureContext = signatureCanvas?.getContext("2d");

let drawing = false;
let lastPoint = null;

function resizeSignatureCanvas() {
  if (!signatureCanvas || !signatureContext) return;

  const rect = signatureCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const pixelRatio = window.devicePixelRatio || 1;

  signatureCanvas.width = rect.width * pixelRatio;
  signatureCanvas.height = rect.height * pixelRatio;

  signatureContext.setTransform(
    pixelRatio,
    0,
    0,
    pixelRatio,
    0,
    0
  );

  signatureContext.lineWidth = 2.5;
  signatureContext.lineCap = "round";
  signatureContext.lineJoin = "round";
  signatureContext.strokeStyle = "#10264a";
}

function getCanvasPoint(event) {
  const rect = signatureCanvas.getBoundingClientRect();

  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}

signatureCanvas?.addEventListener("pointerdown", event => {
  if (!signatureContext) return;

  drawing = true;
  signatureCaptured = true;
  lastPoint = getCanvasPoint(event);

  signatureCanvas.setPointerCapture(event.pointerId);
});

signatureCanvas?.addEventListener("pointermove", event => {
  if (!drawing || !signatureContext || !lastPoint) return;

  const point = getCanvasPoint(event);

  signatureContext.beginPath();
  signatureContext.moveTo(lastPoint.x, lastPoint.y);
  signatureContext.lineTo(point.x, point.y);
  signatureContext.stroke();

  lastPoint = point;
});

function stopDrawing() {
  drawing = false;
  lastPoint = null;
}

signatureCanvas?.addEventListener("pointerup", stopDrawing);
signatureCanvas?.addEventListener("pointercancel", stopDrawing);
signatureCanvas?.addEventListener("pointerleave", stopDrawing);

getElement("clearSignature")?.addEventListener("click", () => {
  if (!signatureCanvas || !signatureContext) return;

  signatureContext.clearRect(
    0,
    0,
    signatureCanvas.width,
    signatureCanvas.height
  );

  signatureCaptured = false;
});

window.addEventListener("resize", resizeSignatureCanvas);

/* -------------------- PRE-APPROVAL SUMMARY -------------------- */

function generatePreapprovalSummary() {
  const container = getElement("preapprovalSummary");
  if (!container) return;

  const amount = Number(getValue("loanAmount"));
  const income = Number(getValue("monthlyIncome"));
  const existingEMI = Number(getValue("existingEMI")) || 0;
  const emi = calculateEMI();

  const totalMonthlyDebt = emi + existingEMI;

  const debtRatio = income > 0
    ? (totalMonthlyDebt / income) * 100
    : 0;

  let affordability = "Income details required";

  if (income > 0) {
    if (debtRatio <= 40) {
      affordability = "Illustrative affordability: Good";
    } else if (debtRatio <= 50) {
      affordability = "Illustrative affordability: Moderate";
    } else {
      affordability = "Illustrative affordability: High monthly burden";
    }
  }

  container.innerHTML = "";

  addReviewItem(container, "Loan amount", formatCurrency(amount));
  addReviewItem(container, "Estimated monthly EMI", formatCurrency(emi));
  addReviewItem(container, "Existing monthly EMI", formatCurrency(existingEMI));
  addReviewItem(container, "Total monthly debt", formatCurrency(totalMonthlyDebt));
  addReviewItem(
    container,
    "Debt-to-income estimate",
    income > 0 ? `${debtRatio.toFixed(1)}%` : "Not available"
  );
  addReviewItem(container, "Estimate", affordability);

  const disclaimer = document.createElement("p");
  disclaimer.className = "summary-disclaimer";
  disclaimer.textContent =
    "This is a frontend estimate only. It is not a bank pre-approval, credit decision, or loan offer.";

  container.appendChild(disclaimer);
}

/* -------------------- AUTO-SAVE / RESUME -------------------- */

// Sensitive identity numbers, document contents, and signatures
// are deliberately excluded from localStorage.

const EXCLUDED_SAVE_FIELDS = new Set([
  "panNumber",
  "aadhaarNumber"
]);

function getFormDataForSave() {
  const data = {};

  form.querySelectorAll("input, select, textarea").forEach(input => {
    if (!input.id || EXCLUDED_SAVE_FIELDS.has(input.id)) return;
    if (input.type === "file") return;
    if (input.id === "signatureCanvas") return;

    if (input.type === "radio") {
      if (input.checked) {
        data[input.name] = input.value;
      }
      return;
    }

    if (input.type === "checkbox") {
      data[input.id] = input.checked;
      return;
    }

    data[input.id] = input.value;
  });

  data.currentStep = currentStep;

  return data;
}

function saveApplication(showConfirmation = true) {
  try {
    const data = getFormDataForSave();

    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

    if (showConfirmation) {
      showMessage(
        "Application details saved in this browser. Documents and identity numbers are not saved.",
        "success"
      );
    }
  } catch (error) {
    console.error(error);
    showMessage("Unable to save. Your browser storage may be full.");
  }
}

function resumeApplication() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) {
      showMessage("No saved application was found.");
      return;
    }

    const data = JSON.parse(saved);

    Object.entries(data).forEach(([key, value]) => {
      if (key === "currentStep") return;

      if (key === "loanType") {
        const radio = document.querySelector(
          `input[name="loanType"][value="${CSS.escape(value)}"]`
        );

        if (radio) radio.checked = true;
        return;
      }

      const input = getElement(key);
      if (!input) return;

      if (input.type === "checkbox") {
        input.checked = Boolean(value);
      } else if (input.type !== "file") {
        input.value = value;
      }
    });

    updateLoanTypeFields();
    updateEmploymentFields();
    updateAddressFields();

    panVerified = false;
    aadhaarVerified = false;
    signatureCaptured = false;

    setText("panStatus", "Verify again");
    setText("aadhaarStatus", "Verify again");

    const resumeStep = Number(data.currentStep) || 0;
    showStep(Math.min(resumeStep, steps.length - 1));

    showMessage(
      "Saved details restored. Re-upload documents and complete verification and signature.",
      "success"
    );
  } catch (error) {
    console.error(error);
    showMessage("Saved application could not be restored.");
  }
}

saveBtn?.addEventListener("click", () => saveApplication(true));
resumeBtn?.addEventListener("click", resumeApplication);

let autoSaveTimer;

form?.addEventListener("input", () => {
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => saveApplication(false), 700);
});

form?.addEventListener("change", () => {
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => saveApplication(false), 700);
});

/* -------------------- FORM SUBMISSION -------------------- */

form?.addEventListener("submit", event => {
  event.preventDefault();

  // Validate all steps before accepting the demo submission.
  for (let index = 0; index < steps.length; index++) {
    showStep(index);

    if (!validateCurrentStep()) {
      showMessage(
        `Please complete the required fields in Step ${index + 1}.`
      );
      return;
    }
  }

  const consent = getElement("consent");
  const signatureConsent = getElement("signatureConsent");

  if (consent && !consent.checked) {
    showStep(7);
    showMessage("Please accept the application consent.");
    return;
  }

  if (signatureConsent && !signatureConsent.checked) {
    showStep(8);
    showMessage("Please accept the signature declaration.");
    return;
  }

  if (!signatureCaptured) {
    showStep(8);
    showMessage("Please sign the application before submitting.");
    return;
  }

  // Never send or store real documents or identity data in this demo.
  showStep(8);

  const submissionId =
    "DEMO-" + Date.now().toString().slice(-8);

  showMessage(
    `Demo application submitted successfully. Reference: ${submissionId}. No real loan application was sent.`,
    "success"
  );

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Demo Submitted";
  }
});

/* -------------------- ADDRESS AUTOCOMPLETE DEMO -------------------- */

// Local city/state suggestions only. A production application should
// connect a verified address provider and PIN-code lookup service.

const citySuggestions = [
  "Bhubaneswar",
  "Cuttack",
  "Bhadrak",
  "Balasore",
  "Puri",
  "Gurugram",
  "New Delhi",
  "Mumbai",
  "Bengaluru",
  "Hyderabad",
  "Chennai",
  "Kolkata",
  "Pune",
  "Jaipur",
  "Lucknow"
];

function addDatalist(inputId, listId, values) {
  const input = getElement(inputId);
  if (!input) return;

  let datalist = getElement(listId);

  if (!datalist) {
    datalist = document.createElement("datalist");
    datalist.id = listId;
    document.body.appendChild(datalist);
  }

  datalist.innerHTML = "";

  values.forEach(value => {
    const option = document.createElement("option");
    option.value = value;
    datalist.appendChild(option);
  });

  input.setAttribute("list", listId);
}

addDatalist("currentCity", "citySuggestions", citySuggestions);
addDatalist("permanentCity", "permanentCitySuggestions", citySuggestions);

/* -------------------- INITIALIZATION -------------------- */

function initializeForm() {
  updateLoanTypeFields();
  updateEmploymentFields();
  updateAddressFields();
  calculateEMI();

  steps.forEach((step, index) => {
    step.hidden = index !== 0;
  });

  showStep(0);

  // Make the signature canvas fit its visible size.
  requestAnimationFrame(resizeSignatureCanvas);
}

initializeForm();

/* -------------------- FORM SUBMISSION -------------------- */

form?.addEventListener("submit", event => {
    event.preventDefault();

    // Validate all steps
    for (let index = 0; index < steps.length; index++) {
        showStep(index);

        if (!validateCurrentStep()) {
            showMessage(
                `Please complete the required fields in Step ${index + 1}.`
            );
            return;
        }
    }

    const consent = getElement("consent");
    const signatureConsent = getElement("signatureConsent");

    if (consent && !consent.checked) {
        showStep(7);
        showMessage("Please accept the application consent.");
        return;
    }

    if (signatureConsent && !signatureConsent.checked) {
        showStep(8);
        showMessage("Please accept the signature declaration.");
        return;
    }

    if (!signatureCaptured) {
        showStep(8);
        showMessage("Please sign the application before submitting.");
        return;
    }

    // Generate demo application reference
    const reference =
        "LOAN-DEMO-" + Math.floor(100000 + Math.random() * 900000);

    // Hide signature form after submission
    const signatureSection = getElement("signatureCanvas")?.closest(".form-group");

    // Show success message
    const approvalMessage = getElement("loanApprovedMessage");

    if (approvalMessage) {
        approvalMessage.hidden = false;
    }

    setText("approvedReference", reference);

    showMessage(
        "Demo application submitted successfully!",
        "success"
    );

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Application Submitted";
    }

    // Hide navigation buttons
    if (backBtn) backBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = true;

    // Scroll to success message
    approvalMessage?.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
});
