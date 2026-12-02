
(() => {
  "use strict";

  const STORAGE_KEY = "mizani_transactions";
  const BUDGET_KEY = "mizani_monthly_budget";

  let transactions = [];
  let currentType = "income";
  let editingId = null;
  let toastTimer;

  const $ = id => document.getElementById(id);

  const els = {
    balance: $("balance"),
    income: $("income"),
    expenses: $("expenses"),
    showIncome: $("showIncome"),
    showExpense: $("showExpense"),
    formSection: $("formSection"),
    formTitle: $("formTitle"),
    form: $("transactionForm"),
    amount: $("amount"),
    description: $("description"),
    category: $("category"),
    date: $("transactionDate"),
    transactions: $("transactions"),
    monthlyExpenses: $("monthlyExpenses"),
    monthlyIncome: $("monthlyIncome"),
    topCategory: $("topCategory"),
    expenseRate: $("expenseRate"),
    monthPicker: $("monthPicker"),
    chart: $("categoryChart"),
    search: $("searchInput"),
    typeFilter: $("typeFilter"),
    categoryFilter: $("categoryFilter"),
    count: $("transactionCount"),
    budgetAmount: $("budgetAmount"),
    budgetProgress: $("budgetProgress"),
    budgetUsed: $("budgetUsed"),
    budgetRemaining: $("budgetRemaining"),
    budgetEditor: $("budgetEditor"),
    budgetInput: $("budgetInput"),
    toast: $("toast")
  };

  const money = n =>
    `${Number(n || 0).toLocaleString("fr-MA", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })} DH`;

  const today = () => new Date().toISOString().slice(0, 10);

  const makeId = () =>
    crypto.randomUUID
      ? crypto.randomUUID()
      : String(Date.now() + Math.random());

  function safeDate(value) {
    if (!value) return new Date();

    const d = new Date(value);

    if (!Number.isNaN(d.getTime())) return d;

    const parts = String(value).split(/[\/.-]/);

    if (parts.length === 3) {
      const [a, b, c] = parts;
      const parsed = new Date(Number(c), Number(b) - 1, Number(a));

      if (!Number.isNaN(parsed.getTime())) return parsed;
    }

    return new Date(0);
  }

  function dateLabel(value) {
    return safeDate(value).toLocaleDateString("ar-MA", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  }

  function selectedMonth() {
    return els.monthPicker.value || today().slice(0, 7);
  }

  function inSelectedMonth(t) {
    const d = safeDate(t.date);

    const month =
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

    return month === selectedMonth();
  }

  function loadData() {
    try {
      const raw = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "[]"
      );

      transactions = Array.isArray(raw)
        ? raw.map(t => ({
            id: t.id || makeId(),
            type: t.type === "expense" ? "expense" : "income",
            amount: Math.max(0, Number(t.amount) || 0),
            description: String(t.description || "عملية"),
            category: String(t.category || "أخرى"),
            date: t.date || today()
          }))
        : [];

    } catch (e) {
      transactions = [];
      showToast("تعذر قراءة البيانات المخزنة");
    }
  }

  function saveData() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(transactions)
      );
    } catch (e) {
      showToast("مساحة التخزين ممتلئة؛ صدر نسخة احتياطية");
    }
  }

  function getBudget() {
    try {
      return Math.max(
        0,
        Number(localStorage.getItem(BUDGET_KEY)) || 0
      );
    } catch (e) {
      return 0;
    }
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      els.toast.classList.remove("show");
    }, 2400);
  }

  function openForm(type) {
    currentType = type;
    editingId = null;

    els.form.reset();
    els.date.value = today();

    els.formTitle.textContent =
      type === "income" ? "إضافة مدخول" : "إضافة مصروف";

    els.formSection.hidden = false;
    els.amount.focus();

    $("saveTransaction").textContent = "حفظ العملية";
  }

  function closeForm() {
    els.formSection.hidden = true;
    editingId = null;
    els.form.reset();
  }

  function saveTransaction(event) {
    event.preventDefault();

    const amount = Number(els.amount.value);
    const description = els.description.value.trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("دخل مبلغ صحيح");
      return;
    }

    if (!description) {
      showToast("دخل وصف العملية");
      return;
    }

    const item = {
      id: editingId || makeId(),
      type: currentType,
      amount,
      description,
      category: els.category.value,
      date: els.date.value || today()
    };

    if (editingId) {
      transactions = transactions.map(t =>
        t.id === editingId ? item : t
      );

      showToast("تبدلات العملية بنجاح");
    } else {
      transactions.unshift(item);
      showToast("تسجلات العملية بنجاح");
    }

    saveData();
    closeForm();
    render();
  }

  function editTransaction(id) {
    const t = transactions.find(x => x.id === id);

    if (!t) return;

    editingId = id;
    currentType = t.type;

    els.formTitle.textContent = "تعديل العملية";
    els.amount.value = t.amount;
    els.description.value = t.description;
    els.category.value = t.category;
    els.date.value = safeDate(t.date).toISOString().slice(0, 10);

    $("saveTransaction").textContent = "حفظ التعديل";

    els.formSection.hidden = false;

    els.formSection.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function deleteTransaction(id) {
    const t = transactions.find(x => x.id === id);

    if (!t) return;

    if (!confirm(`واش متأكد بغيتي تحذف "${t.description}"؟`)) {
      return;
    }

    transactions = transactions.filter(x => x.id !== id);

    saveData();
    render();

    showToast("تحذفات العملية");
  }

  function renderOverview() {
    const inc = transactions
      .filter(t => t.type === "income")
      .reduce((s, t) => s + t.amount, 0);

    const exp = transactions
      .filter(t => t.type === "expense")
      .reduce((s, t) => s + t.amount, 0);

    els.balance.textContent = money(inc - exp);
    els.income.textContent = money(inc);
    els.expenses.textContent = money(exp);
  }

  function renderStats() {
    const monthItems = transactions.filter(inSelectedMonth);

    const monthExp = monthItems.filter(
      t => t.type === "expense"
    );

    const monthInc = monthItems
      .filter(t => t.type === "income")
      .reduce((s, t) => s + t.amount, 0);

    const expTotal = monthExp.reduce(
      (s, t) => s + t.amount,
      0
    );

    const rate = monthInc > 0
      ? (expTotal / monthInc) * 100
      : 0;

    const byCategory = {};

    monthExp.forEach(t => {
      byCategory[t.category] =
        (byCategory[t.category] || 0) + t.amount;
    });

    const sorted = Object.entries(byCategory)
      .sort((a, b) => b[1] - a[1]);

    els.monthlyExpenses.textContent = money(expTotal);
    els.monthlyIncome.textContent = money(monthInc);

    els.topCategory.textContent = sorted.length
      ? `${sorted[0][0]} (${money(sorted[0][1])})`
      : "—";

    els.expenseRate.textContent = `${Math.round(rate)}%`;

    if (!sorted.length) {
      els.chart.innerHTML =
        '<p class="empty">ما كايناش مصاريف فهاد الشهر.</p>';
      return;
    }

    els.chart.innerHTML = sorted.map(([name, value]) => {
      const percent = expTotal
        ? Math.max(2, (value / expTotal) * 100)
        : 0;

      return `
        <div class="chart-row">
          <span>${escapeHtml(name)}</span>
          <div class="chart-track">
            <div class="chart-fill" style="width:${percent}%"></div>
          </div>
          <span class="chart-value">${money(value)}</span>
        </div>
      `;
    }).join("");
  }

  function renderBudget() {
    const budget = getBudget();

    const spent = transactions
      .filter(t => t.type === "expense" && inSelectedMonth(t))
      .reduce((s, t) => s + t.amount, 0);

    els.budgetAmount.textContent = budget
      ? money(budget)
      : "غير محددة";

    els.budgetUsed.textContent =
      `المستعمل: ${money(spent)}`;

    els.budgetRemaining.textContent = budget
      ? `الباقي: ${money(budget - spent)}`
      : "الباقي: —";

    els.budgetProgress.style.width = budget
      ? `${Math.min(100, (spent / budget) * 100)}%`
      : "0%";

    els.budgetProgress.style.background =
      budget && spent > budget ? "var(--red)" : "";
  }

  function renderCategoryOptions() {
    const current = els.categoryFilter.value || "all";

    const cats = [
      ...new Set(transactions.map(t => t.category))
    ].sort();

    els.categoryFilter.innerHTML =
      '<option value="all">جميع الأصناف</option>' +
      cats.map(c =>
        `<option value="${escapeAttr(c)}">${escapeHtml(c)}</option>`
      ).join("");

    if (cats.includes(current)) {
      els.categoryFilter.value = current;
    }
  }

  function renderTransactions() {
    const query = els.search.value.trim().toLowerCase();
    const type = els.typeFilter.value;
    const cat = els.categoryFilter.value;

    const filtered = transactions
      .filter(t =>
        (!query ||
          t.description.toLowerCase().includes(query) ||
          t.category.toLowerCase().includes(query)) &&
        (type === "all" || t.type === type) &&
        (cat === "all" || t.category === cat)
      )
      .sort((a, b) => safeDate(b.date) - safeDate(a.date));

    els.count.textContent = `${filtered.length} عملية`;

    if (!filtered.length) {
      els.transactions.innerHTML =
        '<div class="panel empty">ما لقينا حتى عملية مطابقة.</div>';
      return;
    }

    els.transactions.innerHTML = filtered.map(t => {
      const income = t.type === "income";

      return `
        <article class="transaction">
          <div class="transaction-icon">
            ${income ? "↙" : "↗"}
          </div>

          <div class="transaction-info">
            <strong>${escapeHtml(t.description)}</strong>
            <small>
              ${escapeHtml(t.category)} • ${dateLabel(t.date)}
            </small>
          </div>

          <div class="transaction-side">
            <b class="${income ? "positive" : "negative"}">
              ${income ? "+" : "−"}${money(t.amount)}
            </b>

            <div class="row-actions">
              <button data-edit="${escapeAttr(t.id)}">تعديل</button>
              <button class="delete" data-delete="${escapeAttr(t.id)}">حذف</button>
            </div>
          </div>
        </article>
      `;
    }).join("");
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]);
  }

  function escapeAttr(s) {
    return escapeHtml(s);
  }

  function render() {
    renderOverview();
    renderStats();
    renderBudget();
    renderCategoryOptions();
    renderTransactions();
  }

  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();

    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    const rows = [
      ["النوع", "المبلغ", "الوصف", "الصنف", "التاريخ"],
      ...transactions.map(t => [
        t.type === "income" ? "مدخول" : "مصروف",
        t.amount,
        t.description,
        t.category,
        dateLabel(t.date)
      ])
    ];

    const csv = "\uFEFF" + rows.map(row =>
      row.map(v =>
        `"${String(v).replace(/"/g, '""')}"`
      ).join(";")
    ).join("\n");

    downloadFile(
      "MIZANI-transactions.csv",
      csv,
      "text/csv;charset=utf-8"
    );

    showToast("وجدنا ملف CSV للتصدير");
  }

  function backup() {
    const data = {
      app: "MIZANI",
      version: 1,
      createdAt: new Date().toISOString(),
      transactions,
      budget: getBudget()
    };

    downloadFile(
      "MIZANI-backup.json",
      JSON.stringify(data, null, 2),
      "application/json"
    );

    showToast("تحضرات النسخة الاحتياطية");
  }

  function restore(file) {
    const reader = new FileReader();

    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);

        if (!data || !Array.isArray(data.transactions)) {
          throw new Error("invalid");
        }

        if (!confirm(
          "استرجاع النسخة غادي يعوض العمليات الحالية. واش متأكد؟"
        )) return;

        transactions = data.transactions.map(t => ({
          ...t,
          id: t.id || makeId()
        }));

        if (data.budget !== undefined) {
          localStorage.setItem(
            BUDGET_KEY,
            String(Math.max(0, Number(data.budget) || 0))
          );
        }

        saveData();
        render();
        showToast("ترجعات النسخة الاحتياطية");

      } catch (e) {
        showToast("ملف النسخة الاحتياطية غير صالح");
      }
    };

    reader.readAsText(file);
  }

  // الأزرار والنماذج
  els.showIncome.addEventListener(
    "click",
    () => openForm("income")
  );

  els.showExpense.addEventListener(
    "click",
    () => openForm("expense")
  );

  els.form.addEventListener("submit", saveTransaction);

  $("closeForm").addEventListener("click", closeForm);
  $("cancelEdit").addEventListener("click", closeForm);

  // اختيار الشهر
  els.monthPicker.value = today().slice(0, 7);

  els.monthPicker.addEventListener("change", () => {
    renderStats();
    renderBudget();
  });

  // البحث والتصفية
  [els.search, els.typeFilter, els.categoryFilter]
    .forEach(el => el.addEventListener(
      "input",
      renderTransactions
    ));

  // تعديل وحذف العمليات
  els.transactions.addEventListener("click", e => {
    const edit = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-delete]");

    if (edit) editTransaction(edit.dataset.edit);
    if (del) deleteTransaction(del.dataset.delete);
  });

  // الميزانية
  $("editBudgetBtn").addEventListener("click", () => {
    els.budgetEditor.hidden = !els.budgetEditor.hidden;
    els.budgetInput.value = getBudget() || "";
  });

  $("saveBudget").addEventListener("click", () => {
    const n = Number(els.budgetInput.value);

    if (!Number.isFinite(n) || n < 0) {
      showToast("دخل ميزانية صحيحة");
      return;
    }

    localStorage.setItem(BUDGET_KEY, String(n));
    els.budgetEditor.hidden = true;
    renderBudget();
    showToast("تحفظات الميزانية");
  });

  // التصدير والنسخ الاحتياطي
  $("exportCsv").addEventListener("click", exportCsv);
  $("backupBtn").addEventListener("click", backup);

  $("restoreFile").addEventListener("change", e => {
    if (e.target.files[0]) restore(e.target.files[0]);
    e.target.value = "";
  });

  $("printReport").addEventListener(
    "click",
    () => window.print()
  );

  // تثبيت التطبيق
  let installPrompt = null;

  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    installPrompt = e;
    $("installBtn").hidden = false;
  });

  $("installBtn").addEventListener("click", async () => {
    if (!installPrompt) {
      showToast("التثبيت غير متاح من هاد المتصفح دابا");
      return;
    }

    installPrompt.prompt();
    await installPrompt.userChoice;

    installPrompt = null;
    $("installBtn").hidden = true;
  });

  // تشغيل العمل دون إنترنت بعد النشر على HTTPS
  if (
    "serviceWorker" in navigator &&
    location.protocol.startsWith("http")
  ) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .catch(() => {});
    });
  }

  // تشغيل التطبيق
  loadData();
  render();

})();
