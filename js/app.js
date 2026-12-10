(() => {
  "use strict";

  const STORAGE_KEY = "absen-proto-v3";

  const STAGE_LABELS = {
    head: "Head",
    hr: "HR",
    dir: "Direksi",
  };

  const DEFAULT_WFH_CONDITIONS = [
    "Cuaca buruk atau banjir",
    "Keperluan keluarga mendesak",
    "Pemulihan kesehatan ringan",
    "Penugasan khusus",
  ];

  const DEFAULT_WA_TEMPLATES = {
    approved:
      "Yth. {nama}, pengajuan {jenis} Anda untuk {tanggal} telah DISETUJUI. Terima kasih. - HR Infocom",
    rejected:
      "Yth. {nama}, pengajuan {jenis} Anda untuk {tanggal} DITOLAK oleh {oleh}. Alasan: {catatan}. Silakan hubungi HR bila ada pertanyaan. - HR Infocom",
  };

  const INITIAL_EMPLOYEES = [
    {
      id: "e1",
      nik: "1001",
      wa: "081200000001",
      name: "Sari Wulandari",
      role: "Karyawan",
      pos: "Staf keuangan",
      head: "h1",
    },
    {
      id: "e2",
      nik: "1002",
      wa: "081200000002",
      name: "Budi Santoso",
      role: "Karyawan",
      pos: "Staf operasional",
      head: "h2",
    },
    {
      id: "e3",
      nik: "1003",
      wa: "081200000003",
      name: "Rina Hasibuan",
      role: "Karyawan",
      pos: "Staf pemasaran",
      head: "h2",
    },
    {
      id: "h1",
      nik: "2001",
      wa: "081200000004",
      name: "Dewi Lubis",
      role: "Head",
      pos: "Head keuangan",
      head: "d1",
    },
    {
      id: "h2",
      nik: "2002",
      wa: "081200000005",
      name: "Andi Siregar",
      role: "Head",
      pos: "Head operasional",
      head: "d1",
    },
    {
      id: "r1",
      nik: "3001",
      wa: "081200000006",
      name: "Maya Pohan",
      role: "HR",
      pos: "Head HR",
      head: "d1",
    },
    {
      id: "r2",
      nik: "3002",
      wa: "081200000007",
      name: "Tika Harahap",
      role: "HR",
      pos: "Staf HR (contoh)",
      head: "r1",
    },
    {
      id: "d1",
      nik: "4001",
      wa: "081200000008",
      name: "Hendra Tanjung",
      role: "Direksi",
      pos: "Direktur",
      head: null,
    },
    {
      id: "d2",
      nik: "4002",
      wa: "081200000009",
      name: "Susilo Nasution",
      role: "Direksi",
      pos: "Direktur Utama",
      head: null,
    },
  ];

  const BASE_EMPLOYEE_COUNT = INITIAL_EMPLOYEES.length;
  const BASE_HEAD_MAP = Object.fromEntries(
    INITIAL_EMPLOYEES.map((emp) => [emp.id, emp.head]),
  );

  function createDefaultSettings() {
    return {
      quota: 12,
      quotas: {},
      back: 1,
      jc: [
        { n: "Cuti tahunan", max: 12 },
        { n: "Cuti menikah", max: 3 },
        { n: "Cuti duka", max: 2 },
      ],
      hol: [
        { d: "2026-12-24", n: "Cuti bersama Natal" },
        { d: "2026-12-25", n: "Hari Natal" },
        { d: "2027-01-01", n: "Tahun Baru" },
      ],
    };
  }

  function createDefaultNotes() {
    return [
      {
        to: "e2",
        read: false,
        at: "3 Des 2026",
        st: "proses",
        text: "Pengajuan Cuti tahunan 14 Des 2026 sampai 16 Des 2026 disetujui Head Andi Siregar, berlanjut ke HR.",
      },
    ];
  }

  function createDefaultWaQueue() {
    return [
      {
        id: "w1",
        to: "e3",
        st: "approved",
        sent: false,
        at: "1 Des 2026",
        text: "Yth. Rina Hasibuan, pengajuan Sakit Anda untuk 30 Nov 2026 sampai 1 Des 2026 telah DISETUJUI. Terima kasih. - HR Infocom",
      },
    ];
  }

  const $ = (selector) => document.querySelector(selector);

  function escapeHtml(value) {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return String(value).replace(/[&<>"']/g, (char) => map[char]);
  }

  function parseIsoDate(isoString) {
    const [year, month, day] = isoString.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  function toIsoDate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatDisplayDate(isoString) {
    return parseIsoDate(isoString).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function formatNumberId(num) {
    return String(num).replace(".", ",");
  }

  function formatDateRange(startIso, endIso) {
    const startText = formatDisplayDate(startIso);
    return endIso !== startIso
      ? `${startText} sampai ${formatDisplayDate(endIso)}`
      : startText;
  }

  function formatWaPhone(phone) {
    const digits = String(phone || "").replace(/\D/g, "");
    return digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  }

  function renderTemplate(template, variables) {
    return template.replace(/\{(\w+)\}/g, (match, key) =>
      variables[key] !== undefined ? variables[key] : match,
    );
  }

  /* ==========================================================================
     3. MANAJEMEN STATE & PENYIMPANAN (LOCALSTORAGE)
     ========================================================================== */
  function getEmployeeById(empId) {
    return employees.find((emp) => emp.id === empId);
  }

  function createApprovalLog(approverId, stageKey, action, note = "") {
    const approver = getEmployeeById(approverId);
    return {
      by: approver.name,
      role: STAGE_LABELS[stageKey],
      act: action,
      note,
      at: new Date().toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
  }

  function createSeedRequests() {
    const rawSeeds = [
      {
        id: "s1",
        emp: "e1",
        cat: "Cuti",
        type: "Cuti tahunan",
        start: "2026-10-05",
        end: "2026-10-09",
        half: "",
        days: 5,
        reason: "Pulang kampung bersama keluarga.",
        flow: ["head", "hr", "dir"],
        stage: 3,
        status: "approved",
        log: [
          createApprovalLog("h1", "head", "ok"),
          createApprovalLog("r1", "hr", "ok"),
          createApprovalLog("d1", "dir", "ok"),
        ],
        created: "2026-09-20",
      },
      {
        id: "s2",
        emp: "e2",
        cat: "Cuti",
        type: "Cuti tahunan",
        start: "2026-12-14",
        end: "2026-12-16",
        half: "",
        days: 3,
        reason: "Mengurus perpanjangan dokumen.",
        flow: ["head", "hr"],
        stage: 1,
        status: "proses",
        log: [createApprovalLog("h2", "head", "ok")],
        created: "2026-12-03",
      },
      {
        id: "s3",
        emp: "e3",
        cat: "Sakit",
        type: "",
        start: "2026-11-30",
        end: "2026-12-01",
        half: "",
        days: 2,
        reason: "Demam, ada surat dokter.",
        flow: ["hr"],
        stage: 1,
        status: "approved",
        log: [createApprovalLog("r1", "hr", "ok")],
        created: "2026-11-30",
      },
      {
        id: "s4",
        emp: "e1",
        cat: "Cuti",
        type: "Cuti tahunan",
        start: "2026-12-28",
        end: "2026-12-31",
        half: "",
        days: 4,
        reason: "Libur akhir tahun.",
        flow: ["head", "hr"],
        stage: 0,
        status: "proses",
        log: [],
        created: "2026-12-04",
      },
      {
        id: "s5",
        emp: "e3",
        cat: "Izin",
        type: "",
        start: "2026-12-09",
        end: "2026-12-09",
        half: "siang",
        days: 0.5,
        reason: "Mengurus keperluan di bank.",
        flow: ["hr"],
        stage: 0,
        status: "proses",
        log: [],
        created: "2026-12-08",
      },
      {
        id: "s6",
        emp: "e3",
        cat: "Cuti",
        type: "Cuti tahunan",
        start: "2026-07-06",
        end: "2026-07-20",
        half: "",
        days: 11,
        reason: "Liburan keluarga.",
        flow: ["head", "hr", "dir"],
        stage: 3,
        status: "approved",
        log: [
          createApprovalLog("h2", "head", "ok"),
          createApprovalLog("r1", "hr", "ok"),
          createApprovalLog("d1", "dir", "ok"),
        ],
        created: "2026-06-15",
      },
      {
        id: "s7",
        emp: "e3",
        cat: "Cuti",
        type: "Cuti tahunan",
        start: "2026-12-21",
        end: "2026-12-23",
        half: "",
        days: 3,
        reason: "Persiapan akhir tahun di rumah.",
        flow: ["head", "hr"],
        stage: 1,
        status: "proses",
        log: [createApprovalLog("h2", "head", "ok")],
        created: "2026-12-05",
      },
      {
        id: "s8",
        emp: "r1",
        cat: "Cuti",
        type: "Cuti tahunan",
        start: "2026-12-29",
        end: "2026-12-30",
        half: "",
        days: 2,
        reason: "Keperluan keluarga.",
        flow: ["dir"],
        stage: 0,
        status: "proses",
        log: [],
        created: "2026-12-07",
      },
      {
        id: "s9",
        emp: "e2",
        cat: "Izin",
        type: "",
        start: "2026-12-02",
        end: "2026-12-02",
        half: "",
        days: 1,
        reason: "Mengurus keperluan keluarga.",
        flow: ["hr"],
        stage: 1,
        status: "approved",
        log: [createApprovalLog("r1", "hr", "ok")],
        created: "2026-12-01",
      },
      {
        id: "s10",
        emp: "e2",
        cat: "Sakit",
        type: "",
        start: "2026-12-03",
        end: "2026-12-04",
        half: "",
        days: 2,
        reason: "Flu, istirahat atas anjuran dokter.",
        flow: ["hr"],
        stage: 1,
        status: "approved",
        log: [createApprovalLog("r1", "hr", "ok")],
        created: "2026-12-03",
      },
      {
        id: "s11",
        emp: "e1",
        cat: "WFH",
        type: "Cuaca buruk atau banjir",
        start: "2026-12-08",
        end: "2026-12-08",
        half: "",
        days: 1,
        reason: "Akses jalan ke kantor tergenang.",
        flow: ["head", "hr"],
        stage: 2,
        status: "approved",
        log: [
          createApprovalLog("h1", "head", "ok"),
          createApprovalLog("r1", "hr", "ok"),
        ],
        created: "2026-12-07",
      },
      {
        id: "s12",
        emp: "e2",
        cat: "WFH",
        type: "Keperluan keluarga mendesak",
        start: "2026-12-09",
        end: "2026-12-09",
        half: "",
        days: 1,
        reason: "Mendampingi anggota keluarga ke rumah sakit.",
        flow: ["head", "hr"],
        stage: 2,
        status: "approved",
        log: [
          createApprovalLog("h2", "head", "ok"),
          createApprovalLog("r1", "hr", "ok"),
        ],
        created: "2026-12-08",
      },
      {
        id: "s13",
        emp: "e3",
        cat: "WFH",
        type: "Penugasan khusus",
        start: "2026-12-11",
        end: "2026-12-11",
        half: "",
        days: 1,
        reason: "Menyelesaikan laporan yang butuh fokus.",
        flow: ["head", "hr"],
        stage: 0,
        status: "proses",
        log: [],
        created: "2026-12-10",
      },
      {
        id: "s14",
        emp: "h1",
        cat: "WFH",
        type: "Keperluan keluarga mendesak",
        start: "2026-12-14",
        end: "2026-12-14",
        half: "",
        days: 1,
        reason: "Mengantar keluarga berobat.",
        flow: ["hr"],
        stage: 0,
        status: "proses",
        log: [],
        created: "2026-12-10",
      },
    ];

    rawSeeds.forEach((req) => {
      req.log.forEach((entry) => {
        entry.at = formatDisplayDate(req.created);
      });
    });

    return rawSeeds;
  }

  function loadPersistedData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.reqs)) return parsed;
      }
    } catch (err) {
      console.warn("Gagal memuat data dari localStorage:", err);
    }

    return {
      reqs: createSeedRequests(),
      set: createDefaultSettings(),
      slog: [],
      notes: createDefaultNotes(),
      wa: createDefaultWaQueue(),
    };
  }

  const employees = [...INITIAL_EMPLOYEES];
  const persisted = loadPersistedData();

  const state = {
    reqs: persisted.reqs,
    set: persisted.set || createDefaultSettings(),
    slog: persisted.slog || [],
    extra: persisted.extra || [],
    heads: persisted.heads || {},
    notes: persisted.notes || [],
    wa: persisted.wa || [],
    selectedFormId: null,
    currentUserId: "e1",
    activeTab: "mine",
    rejectingId: null,
    rejectError: "",
  };

  let latestCsvRows = [];

  // Sinkronkan karyawan tambahan & perubahan Head yang tersimpan
  state.extra.forEach((emp) => employees.push(emp));
  employees.forEach((emp) => {
    if (state.heads[emp.id]) {
      emp.head = state.heads[emp.id];
    }
  });

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          reqs: state.reqs,
          set: state.set,
          slog: state.slog,
          extra: state.extra,
          heads: state.heads,
          notes: state.notes,
          wa: state.wa,
        }),
      );
    } catch (err) {
      console.warn("Gagal menyimpan data ke localStorage:", err);
    }
  }

  function addAuditLog(message) {
    const actor = getEmployeeById(state.currentUserId);
    state.slog.unshift({
      by: actor.name,
      t: message,
      at: new Date().toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }),
    });
    state.slog = state.slog.slice(0, 30);
  }

  /* ==========================================================================
     4. LOGIKA BISNIS (HARI KERJA, ALUR PERSETUJUAN, KUOTA CUTI)
     ========================================================================== */
  function isPublicHoliday(isoDate) {
    return state.set.hol.some((holiday) => holiday.d === isoDate);
  }

  function getEmployeeQuota(empId) {
    const customQuota = state.set.quotas[empId];
    return typeof customQuota === "number" ? customQuota : state.set.quota;
  }

  function getWfhConditions() {
    if (!state.set.wc) {
      state.set.wc = [...DEFAULT_WFH_CONDITIONS];
    }
    return state.set.wc;
  }

  function getWaTemplates() {
    if (!state.set.tpl) {
      state.set.tpl = { ...DEFAULT_WA_TEMPLATES };
    }
    return state.set.tpl;
  }

  function calculateWorkingDays(startIso, endIso, halfDay) {
    if (!startIso || !endIso || endIso < startIso) return 0;

    let count = 0;
    const cursor = parseIsoDate(startIso);
    const end = parseIsoDate(endIso);

    while (cursor <= end) {
      const dayOfWeek = cursor.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

      if (!isWeekend && !isPublicHoliday(toIsoDate(cursor))) {
        count++;
      }
      cursor.setDate(cursor.getDate() + 1);
    }

    if (halfDay && startIso === endIso) {
      return count > 0 ? 0.5 : 0;
    }
    return count;
  }

  function getAnnualLeaveBalance(empId) {
    const emp = getEmployeeById(empId);
    let used = emp.used0 || 0;
    let pending = 0;

    state.reqs.forEach((req) => {
      if (req.emp === empId && req.type === "Cuti tahunan") {
        if (req.status === "approved") used += req.days;
        else if (req.status === "proses") pending += req.days;
      }
    });

    const totalQuota = getEmployeeQuota(empId);
    return {
      used,
      pending,
      remaining: Math.max(0, totalQuota - used - pending),
    };
  }

  function isQuotaInsufficient(req) {
    if (req.type !== "Cuti tahunan") return false;
    const balance = getAnnualLeaveBalance(req.emp);
    const availableBeforeThisReq =
      getEmployeeQuota(req.emp) - balance.used - (balance.pending - req.days);
    return req.days > availableBeforeThisReq;
  }

  function getApprovalFlow(emp, category) {
    const supervisor = emp.head ? getEmployeeById(emp.head) : null;
    const hasNonDirectorHead = supervisor && supervisor.role !== "Direksi";

    // Head HR yang melapor langsung ke Direksi
    if (emp.role === "HR" && !hasNonDirectorHead) {
      return ["dir"];
    }

    // Head divisi yang melapor langsung ke Direksi
    if (emp.role === "Head" && supervisor && supervisor.role === "Direksi") {
      const requiresDirector = state.set.deleg === false && category === "Cuti";
      return requiresDirector ? ["hr", "dir"] : ["hr"];
    }

    // Kategori WFH: Atasan langsung -> HR (pencatatan)
    if (category === "WFH") {
      const flow = [hasNonDirectorHead ? "head" : "dir"];
      if (!(supervisor && supervisor.role === "HR")) {
        flow.push("hr");
      }
      return flow;
    }

    // Kategori Izin & Sakit cukup sampai HR
    if (category !== "Cuti") {
      return ["hr"];
    }

    // Kategori Cuti
    if (emp.role === "Direksi") {
      return ["dir"];
    }

    const flow = [];
    if (hasNonDirectorHead) flow.push("head");
    if (!(supervisor && supervisor.role === "HR")) flow.push("hr");
    if (state.set.deleg === false) flow.push("dir");

    return flow;
  }

  function canUserApprove(req, user) {
    if (req.status !== "proses" || user.id === req.emp) return false;

    const currentStage = req.flow[req.stage];
    if (currentStage === "head")
      return getEmployeeById(req.emp).head === user.id;
    if (currentStage === "hr") return user.role === "HR";
    return user.role === "Direksi";
  }

  function getRequestTitle(req) {
    if (req.cat === "Cuti") return req.type;
    if (req.cat === "WFH") return `WFH (${req.type})`;
    return req.cat;
  }

  function sortNewestFirst(a, b) {
    if (a.created === b.created) return 0;
    return a.created < b.created ? 1 : -1;
  }

  function calculateMonthlyDays(req, yearMonth) {
    let total = 0;
    const cursor = parseIsoDate(req.start);
    const end = parseIsoDate(req.end);

    while (cursor <= end) {
      const iso = toIsoDate(cursor);
      const day = cursor.getDay();
      const isWorkday = day !== 0 && day !== 6 && !isPublicHoliday(iso);

      if (iso.startsWith(yearMonth) && isWorkday) {
        total += req.half ? 0.5 : 1;
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    return total;
  }

  /* ==========================================================================
     5. KOMPONEN RENDERING KARTU PENGAJUAN
     ========================================================================== */
  function renderFlowChips(req) {
    const chipsHtml = req.flow
      .map((stageKey, index) => {
        let statusClass = "wait";
        let icon = "";

        if (req.status === "rejected" && index === req.stage) {
          statusClass = "stop";
          icon = " ✕";
        } else if (index < req.stage) {
          statusClass = "done";
          icon = " ✓";
        } else if (req.status === "proses" && index === req.stage) {
          statusClass = "now";
          icon = " …";
        }

        const label =
          stageKey === "hr" && req.cat === "WFH" && req.flow.length > 1
            ? "HR (administrasi)"
            : STAGE_LABELS[stageKey];

        return `<span class="chip ${statusClass}">${label}${icon}</span>`;
      })
      .join("");

    return `<div class="chips">${chipsHtml}</div>`;
  }

  function renderActionButtons(req, user, mode) {
    if (mode === "mine") {
      const canCancel =
        user.id === req.emp && req.status === "proses" && req.log.length === 0;
      return canCancel
        ? `<div class="actions-row"><button class="btn outline sm" data-action="cancel" data-id="${req.id}">Batalkan pengajuan</button></div>`
        : "";
    }

    if (!canUserApprove(req, user)) return "";

    // Form input alasan penolakan saat tombol "Tolak" diklik
    if (state.rejectingId === req.id) {
      return `
        <div class="form-group mt-10">
          <label for="reject-note-input">Alasan penolakan</label>
          <textarea id="reject-note-input"></textarea>
        </div>
        <p class="error-msg">${escapeHtml(state.rejectError)}</p>
        <div class="actions-row">
          <button class="btn bad sm" data-action="reject-submit" data-id="${req.id}">Kirim penolakan</button>
          <button class="btn outline sm" data-action="reject-cancel" data-id="${req.id}">Batal</button>
        </div>
      `;
    }

    const stageKey = req.flow[req.stage];
    const isHrLeaveVerification = stageKey === "hr" && req.cat === "Cuti";
    const isHrWfhAdmin =
      stageKey === "hr" && req.cat === "WFH" && req.stage > 0;

    let approveLabel = "Setujui";
    if (isHrLeaveVerification) {
      approveLabel = req.stage < req.flow.length - 1 ? "Verifikasi" : "Setujui";
    } else if (isHrWfhAdmin) {
      approveLabel = "Catat";
    }

    let buttonsHtml = `<button class="btn sm" data-action="approve" data-id="${req.id}">${approveLabel}</button>`;
    let helperHtml = "";

    if (isHrLeaveVerification) {
      if (isQuotaInsufficient(req)) {
        buttonsHtml += ` <button class="btn bad sm" data-action="reject-quota" data-id="${req.id}">Tolak: jatah cuti habis</button>`;
      } else {
        helperHtml =
          '<p class="meta mt-6">HR hanya bisa menolak jika jatah cuti tidak mencukupi.</p>';
      }
    } else if (!isHrWfhAdmin) {
      buttonsHtml += ` <button class="btn bad sm" data-action="reject-open" data-id="${req.id}">Tolak</button>`;
    }

    return `<div class="actions-row">${buttonsHtml}</div>${helperHtml}`;
  }

  function renderRequestItem(req, user, mode) {
    const requester = getEmployeeById(req.emp);
    const title = getRequestTitle(req);

    const headerHtml =
      mode === "act"
        ? `<strong>${escapeHtml(requester.name)}</strong> <span class="meta">${escapeHtml(requester.pos)}</span><div class="meta">${escapeHtml(title)}</div>`
        : `<strong>${escapeHtml(title)}</strong>`;

    const statusBadgeClass = req.status === "proses" ? "pending" : req.status;
    const statusText =
      req.status === "proses"
        ? `Menunggu ${STAGE_LABELS[req.flow[req.stage]]}`
        : req.status === "approved"
          ? "Disetujui"
          : "Ditolak";

    const dateInfo = `${formatDateRange(req.start, req.end)}, ${formatNumberId(req.days)} hari kerja${req.half ? ` (setengah hari, ${req.half})` : ""}`;

    let balanceHintHtml = "";
    if (mode === "act" && req.type === "Cuti tahunan") {
      const balance = getAnnualLeaveBalance(req.emp);
      const sisaSebelum = Math.max(
        0,
        getEmployeeQuota(req.emp) - balance.used - (balance.pending - req.days),
      );
      balanceHintHtml = `<div class="meta">Sisa cuti tahunan karyawan: ${formatNumberId(sisaSebelum)} hari sebelum pengajuan ini</div>`;
    }

    const logLinesHtml = req.log
      .map((entry) => {
        const verb =
          entry.act === "ok"
            ? entry.role === "HR" && req.cat === "WFH" && req.flow.length > 1
              ? "mencatat"
              : "menyetujui"
            : "menolak";
        const noteText = entry.note ? `: ${escapeHtml(entry.note)}` : "";
        return `<div class="meta">${escapeHtml(entry.role)} ${escapeHtml(entry.by)} ${verb}${noteText}</div>`;
      })
      .join("");

    return `
      <li class="item">
        <div class="item-header">
          <div>${headerHtml}</div>
          <span class="badge st-${statusBadgeClass}">${statusText}</span>
        </div>
        <div class="meta">${dateInfo}</div>
        ${balanceHintHtml}
        <p class="reason">${escapeHtml(req.reason)}</p>
        ${renderFlowChips(req)}
        ${logLinesHtml}
        ${renderActionButtons(req, user, mode)}
      </li>
    `;
  }

  function renderRequestList(listElement, items, user, mode, emptyMessage) {
    listElement.innerHTML = items.length
      ? items.map((req) => renderRequestItem(req, user, mode)).join("")
      : `<li class="empty">${emptyMessage}</li>`;
  }

  /* ==========================================================================
     6. RENDERING PER HALAMAN / TAB
     ========================================================================== */
  function updateCategoryDropdowns() {
    const category = $("#req-category").value;
    const isWfh = category === "WFH";
    const options = isWfh
      ? getWfhConditions()
      : state.set.jc.map((item) => item.n);
    const currentValue = $("#req-type").value;

    $("#req-type-label").textContent = isWfh ? "Kondisi WFH" : "Jenis cuti";
    $("#req-type").innerHTML = options
      .map((opt) => `<option>${escapeHtml(opt)}</option>`)
      .join("");
    $("#req-type").value = currentValue;

    if (!$("#req-type").value) {
      $("#req-type").selectedIndex = 0;
    }
  }

  function updateRequestPreview() {
    updateCategoryDropdowns();

    const user = getEmployeeById(state.currentUserId);
    const category = $("#req-category").value;
    const halfDay = $("#req-halfday").value;
    const startIso = $("#req-start").value;
    const endIso = halfDay ? startIso : $("#req-end").value;

    $("#req-type-row").hidden = category !== "Cuti" && category !== "WFH";
    $("#req-end").disabled = Boolean(halfDay);
    if (halfDay) $("#req-end").value = startIso;

    const flowText = getApprovalFlow(user, category)
      .map((stage) =>
        stage === "head"
          ? `Head (${getEmployeeById(user.head).name})`
          : STAGE_LABELS[stage],
      )
      .join(" → ");

    const days = calculateWorkingDays(startIso, endIso, halfDay);
    let durationText = "";

    if (startIso && endIso && endIso >= startIso) {
      durationText = `Lama: ${formatNumberId(days)} hari kerja.`;
      if (
        category === "Cuti" &&
        $("#req-type").value === "Cuti tahunan" &&
        days > 0
      ) {
        durationText += " Mengurangi sisa cuti tahunan.";
      } else if (category === "WFH") {
        durationText += " Dihitung hadir, tidak mengurangi jatah cuti.";
      }
      durationText += " ";
    }

    $("#req-preview").textContent = `${durationText}Alur: ${flowText}.`;
  }

  function renderNotifications() {
    const user = getEmployeeById(state.currentUserId);
    const unreadNotes = state.notes.filter(
      (note) => note.to === user.id && !note.read,
    );

    $("#notifications-card").hidden = unreadNotes.length === 0;
    $("#notifications-list").innerHTML = unreadNotes
      .slice(0, 5)
      .map((note) => {
        const badgeClass =
          note.st === "rejected"
            ? "rejected"
            : note.st === "approved"
              ? "approved"
              : "pending";
        const badgeLabel =
          note.st === "rejected"
            ? "Ditolak"
            : note.st === "approved"
              ? "Disetujui"
              : "Diproses";
        return `
        <li class="item">
          <span class="badge st-${badgeClass}">${badgeLabel}</span> ${escapeHtml(note.text)}
          <div class="meta">${escapeHtml(note.at)}</div>
        </li>
      `;
      })
      .join("");

    $("#tab-mine").textContent =
      `Pengajuan saya${unreadNotes.length ? ` (${unreadNotes.length} baru)` : ""}`;
  }

  function renderEmployeeDirectory() {
    const selectedUser = state.currentUserId;
    $("#current-user-select").innerHTML = employees
      .map((emp) => {
        const roleDetail =
          emp.role !== emp.pos ? `${emp.role}, ${emp.pos}` : emp.role;
        return `<option value="${emp.id}">${escapeHtml(emp.name)} (${escapeHtml(roleDetail)})</option>`;
      })
      .join("");
    $("#current-user-select").value = selectedUser;

    const selectedHead = $("#emp-head").value;
    const supervisors = employees.filter((emp) => emp.role !== "Karyawan");
    $("#emp-head").innerHTML = supervisors
      .map(
        (sup) =>
          `<option value="${sup.id}">${escapeHtml(sup.name)} (${escapeHtml(sup.pos)})</option>`,
      )
      .join("");
    if (selectedHead) $("#emp-head").value = selectedHead;

    $("#emp-quota").placeholder = `Default ${formatNumberId(state.set.quota)}`;
    $("#emp-head").disabled = $("#emp-role").value === "Direksi";

    // Tabel daftar karyawan
    $("#employees-tbody").innerHTML = employees
      .map((emp) => {
        const headDropdown =
          emp.role === "Direksi"
            ? "-"
            : `<select data-head-select="${emp.id}" aria-label="Head ${escapeHtml(emp.name)}" style="min-width:170px">
            ${employees
              .filter(
                (candidate) =>
                  candidate.role !== "Karyawan" && candidate.id !== emp.id,
              )
              .map(
                (candidate) =>
                  `<option value="${candidate.id}"${candidate.id === emp.head ? " selected" : ""}>${escapeHtml(candidate.name)} (${escapeHtml(candidate.pos)})</option>`,
              )
              .join("")}
          </select>`;

        return `
        <tr>
          <td>${escapeHtml(emp.name)}</td>
          <td>${escapeHtml(emp.nik || "-")}</td>
          <td>${escapeHtml(emp.pos)}</td>
          <td>${escapeHtml(emp.role)}</td>
          <td>${headDropdown}</td>
          <td>${escapeHtml(emp.wa || "-")}</td>
          <td>${formatNumberId(getAnnualLeaveBalance(emp.id).remaining)} hari</td>
        </tr>
      `;
      })
      .join("");
  }

  function renderWhatsAppQueue() {
    const user = getEmployeeById(state.currentUserId);
    const pendingList = state.wa.filter((item) => !item.sent);
    $("#tab-whatsapp").textContent = `Antrean WA (${pendingList.length})`;

    if (user.role !== "HR") return;

    const buildWaItem = (item) => {
      const recipient = getEmployeeById(item.to);
      const waNumber = recipient ? formatWaPhone(recipient.wa) : "";
      const waLink = waNumber
        ? `<a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${waNumber}?text=${encodeURIComponent(item.text)}">Buka WhatsApp</a>`
        : '<span class="error-msg">Nomor WhatsApp belum diisi.</span>';

      const statusBadge =
        item.st === "approved"
          ? '<span class="badge st-approved">Disetujui</span>'
          : '<span class="badge st-rejected">Ditolak</span>';

      const actionButtons = item.sent
        ? ""
        : `<div class="actions-row">${waLink} <button class="btn outline sm" data-wa-sent="${item.id}">Tandai terkirim</button></div>`;

      return `
        <li class="item">
          <div class="item-header">
            <div><strong>${escapeHtml(recipient ? recipient.name : "-")}</strong> <span class="meta">${escapeHtml(recipient?.wa || "")}</span></div>
            ${statusBadge}
          </div>
          <p class="reason">${escapeHtml(item.text)}</p>
          <div class="meta">${escapeHtml(item.at)}</div>
          ${actionButtons}
        </li>
      `;
    };

    $("#wa-pending-list").innerHTML = pendingList.length
      ? pendingList.map(buildWaItem).join("")
      : '<li class="empty">Tidak ada kabar yang perlu dikirim.</li>';

    const sentList = state.wa.filter((item) => item.sent);
    $("#wa-sent-list").innerHTML = sentList.length
      ? sentList.map(buildWaItem).join("")
      : '<li class="empty">Belum ada yang terkirim.</li>';
  }

  function renderReportsAndRecap() {
    const user = getEmployeeById(state.currentUserId);
    if (user.role === "Karyawan") return;

    if (!$("#report-month").value) {
      $("#report-month").value = toIsoDate(new Date()).slice(0, 7);
    }

    const yearMonth = $("#report-month").value;
    if (!yearMonth) return;

    const visibleEmployees = employees
      .filter((emp) => (user.role === "Head" ? emp.head === user.id : true))
      .sort((a, b) => a.name.localeCompare(b.name));

    const periodLabel = parseIsoDate(`${yearMonth}-01`).toLocaleDateString(
      "id-ID",
      {
        month: "long",
        year: "numeric",
      },
    );

    $("#report-scope").textContent =
      `Periode ${periodLabel}. ${user.role === "Head" ? "Menampilkan anggota tim Anda." : "Menampilkan seluruh karyawan."}`;

    latestCsvRows = [];
    const totals = { Cuti: 0, Izin: 0, Sakit: 0, WFH: 0 };
    let pendingCount = 0;
    const formatZeroDash = (val) => (val ? formatNumberId(val) : "-");

    // Tabel rekap per karyawan
    const reportRowsHtml = visibleEmployees
      .map((emp) => {
        const counts = { Cuti: 0, Izin: 0, Sakit: 0, WFH: 0 };

        state.reqs.forEach((req) => {
          if (req.emp !== emp.id) return;
          const daysInMonth = calculateMonthlyDays(req, yearMonth);
          if (req.status === "approved") {
            counts[req.cat] += daysInMonth;
          } else if (req.status === "proses" && daysInMonth > 0) {
            pendingCount++;
          }
        });

        totals.Cuti += counts.Cuti;
        totals.Izin += counts.Izin;
        totals.Sakit += counts.Sakit;
        totals.WFH += counts.WFH;

        const totalAbsent = counts.Cuti + counts.Izin + counts.Sakit;
        const remainingLeave = getAnnualLeaveBalance(emp.id).remaining;

        latestCsvRows.push([
          emp.name,
          emp.pos,
          counts.Cuti,
          counts.Izin,
          counts.Sakit,
          totalAbsent,
          counts.WFH,
          remainingLeave,
        ]);

        return `
        <tr>
          <td>${escapeHtml(emp.name)}</td>
          <td>${escapeHtml(emp.pos)}</td>
          <td class="text-right">${formatZeroDash(counts.Cuti)}</td>
          <td class="text-right">${formatZeroDash(counts.Izin)}</td>
          <td class="text-right">${formatZeroDash(counts.Sakit)}</td>
          <td class="text-right"><b>${formatZeroDash(totalAbsent)}</b></td>
          <td class="text-right">${formatZeroDash(counts.WFH)}</td>
          <td class="text-right">${formatNumberId(remainingLeave)} hari</td>
        </tr>
      `;
      })
      .join("");

    $("#report-tbody").innerHTML =
      reportRowsHtml ||
      '<tr><td colspan="8" class="empty">Belum ada anggota tim.</td></tr>';

    // Kartu ringkasan atas
    const summaryCards = [
      ["Hari cuti", totals.Cuti],
      ["Hari izin", totals.Izin],
      ["Hari sakit", totals.Sakit],
      ["Total tidak hadir", totals.Cuti + totals.Izin + totals.Sakit],
      ["Hari WFH (hadir)", totals.WFH],
      ["Pengajuan menunggu", pendingCount],
    ];

    $("#report-summary").innerHTML = summaryCards
      .map(
        ([label, val]) =>
          `<div class="summary-card"><b>${formatNumberId(val)}</b><span>${label}</span></div>`,
      )
      .join("");

    // Tabel detail WFH bulan terpilih
    let wfhRowsHtml = "";
    visibleEmployees.forEach((emp) => {
      state.reqs.forEach((req) => {
        if (
          req.emp === emp.id &&
          req.cat === "WFH" &&
          req.status === "approved"
        ) {
          const daysInMonth = calculateMonthlyDays(req, yearMonth);
          if (daysInMonth > 0) {
            wfhRowsHtml += `
              <tr>
                <td>${escapeHtml(emp.name)}</td>
                <td>${formatDateRange(req.start, req.end)}</td>
                <td>${escapeHtml(req.type)}</td>
                <td class="text-right">${formatNumberId(daysInMonth)}</td>
              </tr>
            `;
          }
        }
      });
    });
    $("#wfh-tbody").innerHTML =
      wfhRowsHtml ||
      '<tr><td colspan="4" class="empty">Tidak ada WFH pada bulan ini.</td></tr>';

    // Rekap tahunan WFH
    renderYearlyWfhRecap(
      yearMonth.slice(0, 4),
      visibleEmployees,
      formatZeroDash,
    );
  }

  function renderYearlyWfhRecap(year, visibleEmployees, formatZeroDash) {
    const monthlyTotals = {};
    const byCondition = {};
    const byEmployee = {};
    let totalRequests = 0;

    state.reqs.forEach((req) => {
      const isVisible = visibleEmployees.some((emp) => emp.id === req.emp);
      if (req.cat !== "WFH" || req.status !== "approved" || !isVisible) return;

      let yearDays = 0;
      for (let m = 1; m <= 12; m++) {
        const key = `${year}-${String(m).padStart(2, "0")}`;
        const days = calculateMonthlyDays(req, key);
        if (days > 0) {
          monthlyTotals[key] = (monthlyTotals[key] || 0) + days;
          yearDays += days;
        }
      }

      if (yearDays > 0) {
        totalRequests++;
        byCondition[req.type] = byCondition[req.type] || { days: 0, count: 0 };
        byCondition[req.type].days += yearDays;
        byCondition[req.type].count++;

        byEmployee[req.emp] = byEmployee[req.emp] || { days: 0, count: 0 };
        byEmployee[req.emp].days += yearDays;
        byEmployee[req.emp].count++;
      }
    });

    let totalDaysYear = 0;
    let semester1Days = 0;
    let semester2Days = 0;

    for (let m = 1; m <= 12; m++) {
      const val = monthlyTotals[`${year}-${String(m).padStart(2, "0")}`] || 0;
      totalDaysYear += val;
      if (m <= 6) semester1Days += val;
      else semester2Days += val;
    }

    const uniqueUsers = Object.keys(byEmployee).length;
    const avgPerUser = uniqueUsers
      ? formatNumberId(Math.round((totalDaysYear / uniqueUsers) * 10) / 10)
      : "-";
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "Mei",
      "Jun",
      "Jul",
      "Agu",
      "Sep",
      "Okt",
      "Nov",
      "Des",
    ];

    const makeCard = (val, label) =>
      `<div class="summary-card"><b>${val}</b><span>${label}</span></div>`;
    const makeTable = (headers, rows) => `
      <div class="table-wrapper mb-14">
        <table><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table>
      </div>
    `;

    const monthRows = monthNames
      .map((name, idx) => {
        const key = `${year}-${String(idx + 1).padStart(2, "0")}`;
        return `<tr><td>${name}</td><td class="text-right">${formatZeroDash(monthlyTotals[key] || 0)}</td></tr>`;
      })
      .join("");

    const conditionRows =
      Object.keys(byCondition)
        .sort((a, b) => byCondition[b].days - byCondition[a].days)
        .map(
          (cond) =>
            `<tr><td>${escapeHtml(cond)}</td><td class="text-right">${byCondition[cond].count}</td><td class="text-right">${formatNumberId(byCondition[cond].days)}</td></tr>`,
        )
        .join("") ||
      '<tr><td colspan="3" class="empty">Belum ada data.</td></tr>';

    const employeeRows =
      Object.keys(byEmployee)
        .sort((a, b) => byEmployee[b].days - byEmployee[a].days)
        .map(
          (empId) =>
            `<tr><td>${escapeHtml(getEmployeeById(empId).name)}</td><td class="text-right">${byEmployee[empId].count}</td><td class="text-right">${formatNumberId(byEmployee[empId].days)}</td></tr>`,
        )
        .join("") ||
      '<tr><td colspan="3" class="empty">Belum ada data.</td></tr>';

    $("#wfh-yearly-recap").innerHTML = `
      <h2 class="mt-24">Rekap WFH tahun ${year}</h2>
      <p class="meta">Dasar usulan kebijakan WFH. Hanya WFH yang sudah dicatat HR (status Disetujui) yang dihitung. Tahun mengikuti bulan yang dipilih di atas.</p>
      <div class="summary-grid">
        ${makeCard(formatNumberId(totalDaysYear), "Hari WFH setahun")}
        ${makeCard(formatNumberId(semester1Days), "Semester I")}
        ${makeCard(formatNumberId(semester2Days), "Semester II")}
        ${makeCard(totalRequests, "Pengajuan")}
        ${makeCard(uniqueUsers, "Karyawan pengguna")}
        ${makeCard(avgPerUser, "Rata-rata hari per pengguna")}
      </div>
      ${makeTable('<th>Bulan</th><th class="text-right">Hari WFH</th>', monthRows)}
      ${makeTable('<th>Kondisi</th><th class="text-right">Pengajuan</th><th class="text-right">Hari</th>', conditionRows)}
      ${makeTable('<th>Karyawan</th><th class="text-right">Pengajuan</th><th class="text-right">Hari</th>', employeeRows)}
    `;
  }

  function renderTransactionsAndPrintForm() {
    const user = getEmployeeById(state.currentUserId);
    $("#transactions-box").hidden = user.role !== "HR";

    if (user.role === "HR") {
      const yearMonth = $("#report-month").value;
      const filteredReqs = state.reqs
        .filter(
          (req) =>
            !yearMonth ||
            (req.start.slice(0, 7) <= yearMonth &&
              req.end.slice(0, 7) >= yearMonth),
        )
        .sort(sortNewestFirst);

      $("#transactions-tbody").innerHTML = filteredReqs.length
        ? filteredReqs
            .map((req) => {
              const emp = getEmployeeById(req.emp);
              const statusClass =
                req.status === "proses" ? "pending" : req.status;
              const statusText =
                req.status === "proses"
                  ? `Menunggu ${STAGE_LABELS[req.flow[req.stage]]}`
                  : req.status === "approved"
                    ? "Disetujui"
                    : "Ditolak";

              return `
              <tr>
                <td>${escapeHtml(req.id.toUpperCase())}</td>
                <td>${escapeHtml(emp.name)}</td>
                <td>${escapeHtml(getRequestTitle(req))}</td>
                <td>${formatDateRange(req.start, req.end)}</td>
                <td class="text-right">${formatNumberId(req.days)}</td>
                <td><span class="badge st-${statusClass}">${statusText}</span></td>
                <td><button class="btn outline sm" data-open-form="${req.id}">Formulir</button></td>
              </tr>
            `;
            })
            .join("")
        : '<tr><td colspan="7" class="empty">Tidak ada transaksi pada bulan ini.</td></tr>';
    } else {
      state.selectedFormId = null;
    }

    // Tampilan formulir cetak jika dipilih
    const selectedReq = state.reqs.find(
      (req) => req.id === state.selectedFormId,
    );
    $("#report-main-view").hidden = Boolean(selectedReq);
    $("#print-form-view").hidden = !selectedReq;

    if (!selectedReq) return;

    const emp = getEmployeeById(selectedReq.emp);
    const head = emp.head ? getEmployeeById(emp.head) : null;
    const title = getRequestTitle(selectedReq);
    const statusText =
      selectedReq.status === "proses"
        ? `Menunggu ${STAGE_LABELS[selectedReq.flow[selectedReq.stage]]}`
        : selectedReq.status === "approved"
          ? "Disetujui"
          : "Ditolak";

    const detailPairs = [
      ["Nama", emp.name],
      ["Jabatan", emp.pos],
      ["Head", head ? `${head.name} (${head.pos})` : "-"],
      ["Jenis", title],
      ["Tanggal", formatDateRange(selectedReq.start, selectedReq.end)],
      [
        "Lama",
        `${formatNumberId(selectedReq.days)} hari kerja${selectedReq.half ? ` (setengah hari, ${selectedReq.half})` : ""}`,
      ],
      ["Alasan", selectedReq.reason],
      ["Status", statusText],
    ];

    const approvalRows = selectedReq.flow
      .map((stageKey, idx) => {
        const logEntry = selectedReq.log[idx];
        const isWaiting =
          selectedReq.status === "proses" && idx === selectedReq.stage;

        let stageTitle = STAGE_LABELS[stageKey];
        if (
          stageKey === "hr" &&
          selectedReq.cat === "Cuti" &&
          selectedReq.flow.length > 1
        )
          stageTitle = "HR (verifikasi)";
        if (
          stageKey === "hr" &&
          selectedReq.cat === "WFH" &&
          selectedReq.flow.length > 1
        )
          stageTitle = "HR (administrasi)";

        let decisionText = isWaiting ? "Menunggu" : "-";
        if (logEntry) {
          decisionText =
            logEntry.act === "ok"
              ? stageKey === "hr" &&
                selectedReq.cat === "WFH" &&
                selectedReq.flow.length > 1
                ? "Mencatat"
                : "Menyetujui"
              : "Menolak";
        }

        return `
        <tr>
          <td>${stageTitle}</td>
          <td>${logEntry ? escapeHtml(logEntry.by) : "-"}</td>
          <td>${decisionText}</td>
          <td>${logEntry ? escapeHtml(logEntry.at || "-") : "-"}</td>
          <td>${logEntry?.note ? escapeHtml(logEntry.note) : ""}</td>
          <td style="min-width:70px"></td>
        </tr>
      `;
      })
      .join("");

    $("#print-form-view").innerHTML = `
      <div class="noprint actions-row" style="margin:0 0 12px">
        <button class="btn outline sm" id="close-print-form-btn">Kembali ke laporan</button>
      </div>
      <div class="print-header">
        <img src="${$("#brand-logo").src}" alt="Logo Infocom" style="height:30px">
        <strong>Formulir pengajuan ketidakhadiran</strong>
      </div>
      <h2 style="font-size:20px">Formulir pengajuan ${escapeHtml(title)}</h2>
      <p class="meta">Nomor ${escapeHtml(selectedReq.id.toUpperCase())}, diajukan ${formatDisplayDate(selectedReq.created)}</p>
      <div class="table-wrapper">
        <table class="kv-table">
          <tbody>
            ${detailPairs.map(([k, v]) => `<tr><th>${k}</th><td>${escapeHtml(v)}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
      <h2 class="mt-20">Persetujuan</h2>
      <div class="table-wrapper">
        <table>
          <thead>
            <tr><th>Tahap</th><th>Nama</th><th>Keputusan</th><th>Waktu</th><th>Catatan</th><th>Paraf</th></tr>
          </thead>
          <tbody>${approvalRows}</tbody>
        </table>
      </div>
      <div class="noprint actions-row mt-16">
        <button class="btn sm" id="trigger-print-btn">Cetak / Simpan PDF</button>
      </div>
    `;
  }

  function renderSettingsTab() {
    if (getEmployeeById(state.currentUserId).role !== "HR") return;

    const settings = state.set;
    $("#set-hr-delegation").checked = settings.deleg !== false;
    $("#set-wfh-conditions").value = getWfhConditions().join("\n");
    $("#tpl-wa-approved").value = getWaTemplates().approved;
    $("#tpl-wa-rejected").value = getWaTemplates().rejected;
    $("#set-default-quota").value = settings.quota;
    $("#set-sick-backdate").value = settings.back;

    // Kuota per karyawan
    $("#set-quotas-tbody").innerHTML = employees
      .filter((emp) => emp.role !== "Direksi")
      .map(
        (emp) => `
        <tr>
          <td>${escapeHtml(emp.name)}</td>
          <td><input type="number" min="0" step="0.5" data-emp-quota="${emp.id}" value="${getEmployeeQuota(emp.id)}" aria-label="Jatah ${escapeHtml(emp.name)}"></td>
        </tr>
      `,
      )
      .join("");

    // Jenis cuti
    $("#set-leave-types-tbody").innerHTML = settings.jc
      .map(
        (leaveType, idx) => `
      <tr>
        <td>${escapeHtml(leaveType.n)}</td>
        <td>${idx === 0 ? "ikut jatah tahunan" : `<input type="number" min="1" data-leave-max="${idx}" value="${leaveType.max}" aria-label="Maksimal hari ${escapeHtml(leaveType.n)}">`}</td>
        <td>${idx === 0 ? "" : `<button class="btn bad sm" data-setting-action="delete-leave-type" data-index="${idx}">Hapus</button>`}</td>
      </tr>
    `,
      )
      .join("");

    // Daftar libur nasional
    $("#set-holidays-list").innerHTML = settings.hol.length
      ? settings.hol
          .map(
            (hol, idx) => `
          <li class="item">
            <div class="item-header">
              <div><strong>${escapeHtml(hol.n)}</strong><div class="meta">${formatDisplayDate(hol.d)}</div></div>
              <button class="btn bad sm" data-setting-action="delete-holiday" data-index="${idx}">Hapus</button>
            </div>
          </li>
        `,
          )
          .join("")
      : '<li class="empty">Belum ada tanggal libur.</li>';

    // Log perubahan pengaturan
    $("#set-audit-log").innerHTML = state.slog.length
      ? state.slog
          .map(
            (log) =>
              `<li class="item"><div class="meta">${escapeHtml(log.at)}</div>${escapeHtml(log.by)}: ${escapeHtml(log.t)}</li>`,
          )
          .join("")
      : '<li class="empty">Belum ada perubahan.</li>';
  }

  /* ==========================================================================
     7. RENDER UTAMA APLIKASI
     ========================================================================== */
  function renderApp() {
    const currentUser = getEmployeeById(state.currentUserId);
    const pendingActions = state.reqs
      .filter((req) => canUserApprove(req, currentUser))
      .sort(sortNewestFirst);

    // Visibilitas tab berdasarkan peran
    const isEmployee = currentUser.role === "Karyawan";
    const isHr = currentUser.role === "HR";

    $("#tab-actions").hidden = isEmployee;
    $("#tab-employees").hidden = !isHr;
    $("#tab-settings").hidden = !isHr;
    $("#tab-reports").hidden = isEmployee;
    $("#tab-whatsapp").hidden = !isHr;
    $("#tab-actions").textContent = `Perlu tindakan (${pendingActions.length})`;

    // Alihkan ke tab utama jika tab aktif tidak diizinkan untuk peran ini
    if (
      (state.activeTab === "actions" && isEmployee) ||
      ((state.activeTab === "employees" ||
        state.activeTab === "settings" ||
        state.activeTab === "whatsapp") &&
        !isHr) ||
      (state.activeTab === "reports" && isEmployee)
    ) {
      state.activeTab = "mine";
    }

    const tabs = [
      ["mine", "#tab-mine", "#view-mine"],
      ["actions", "#tab-actions", "#view-actions"],
      ["employees", "#tab-employees", "#view-employees"],
      ["settings", "#tab-settings", "#view-settings"],
      ["reports", "#tab-reports", "#view-reports"],
      ["whatsapp", "#tab-whatsapp", "#view-whatsapp"],
    ];

    tabs.forEach(([tabKey, btnSelector, viewSelector]) => {
      $(btnSelector).setAttribute("aria-pressed", state.activeTab === tabKey);
      $(viewSelector).hidden = state.activeTab !== tabKey;
    });

    // Kartu saldo cuti tahunan
    const balance = getAnnualLeaveBalance(currentUser.id);
    const totalQuota = Math.max(getEmployeeQuota(currentUser.id), 1);

    $("#leave-remaining").textContent = formatNumberId(balance.remaining);
    $("#leave-quota-label").textContent =
      `hari tersisa dari ${formatNumberId(getEmployeeQuota(currentUser.id))}`;
    $("#bar-used").style.width =
      `${Math.min((balance.used / totalQuota) * 100, 100)}%`;
    $("#bar-pending").style.width =
      `${(Math.min(balance.pending, Math.max(0, totalQuota - balance.used)) / totalQuota) * 100}%`;
    $("#leave-legend").textContent =
      `${formatNumberId(balance.used)} hari terpakai, ${formatNumberId(balance.pending)} hari menunggu persetujuan.`;

    // Informasi atasan langsung
    const head = currentUser.head ? getEmployeeById(currentUser.head) : null;
    let supervisorText = "Anda tidak memiliki Head.";
    if (head) {
      supervisorText = `Head Anda: ${head.name} (${head.pos}).`;
      if (currentUser.role === "HR" && head.role === "Direksi") {
        supervisorText += " Pengajuan Anda langsung ke Direksi.";
      } else if (head.role === "Direksi") {
        supervisorText += " Tahap Head dilewati untuk pengajuan cuti.";
      }
    }
    $("#supervisor-info").textContent = supervisorText;

    // Daftar pengajuan saya & daftar tindakan
    const myRequests = state.reqs
      .filter((req) => req.emp === currentUser.id)
      .sort(sortNewestFirst);
    renderRequestList(
      $("#my-requests-list"),
      myRequests,
      currentUser,
      "mine",
      "Belum ada pengajuan. Isi formulir untuk mengajukan ketidakhadiran.",
    );

    $("#actions-heading").textContent =
      `Perlu tindakan (${pendingActions.length})`;
    renderRequestList(
      $("#actions-list"),
      pendingActions,
      currentUser,
      "act",
      "Tidak ada pengajuan yang menunggu tindakan Anda.",
    );

    // Render sub-komponen lainnya
    updateCategoryDropdowns();
    renderSettingsTab();
    renderReportsAndRecap();
    renderEmployeeDirectory();
    renderNotifications();
    renderTransactionsAndPrintForm();
    renderWhatsAppQueue();
    updateRequestPreview();
  }

  /* ==========================================================================
     8. EVENT HANDLERS (AKSI PENGGUNA)
     ========================================================================== */
  function handleSubmitRequest() {
    const user = getEmployeeById(state.currentUserId);
    const category = $("#req-category").value;
    const type =
      category === "Cuti" || category === "WFH" ? $("#req-type").value : "";
    const halfDay = $("#req-halfday").value;
    const startIso = $("#req-start").value;
    const endIso = halfDay ? startIso : $("#req-end").value;
    const reason = $("#req-reason").value.trim();

    $("#req-success").textContent = "";

    const workingDays = calculateWorkingDays(startIso, endIso, halfDay);
    const minSickDate = new Date();
    minSickDate.setDate(minSickDate.getDate() - state.set.back);

    const leaveConfig =
      category === "Cuti" ? state.set.jc.find((item) => item.n === type) : null;

    const isOverlapping = state.reqs.some((req) => {
      if (req.emp !== user.id || req.status === "rejected") return false;
      if (startIso > req.end || endIso < req.start) return false;
      // Izinkan setengah hari berbeda (pagi & siang) pada tanggal tunggal yang sama
      const isDifferentHalfSameDay =
        halfDay &&
        req.half &&
        halfDay !== req.half &&
        startIso === req.start &&
        startIso === req.end &&
        req.start === req.end;
      return !isDifferentHalfSameDay;
    });

    let errorMessage = "";
    if (!startIso || !endIso) {
      errorMessage = "Pilih tanggal mulai dan tanggal selesai.";
    } else if (endIso < startIso) {
      errorMessage = "Tanggal selesai tidak boleh sebelum tanggal mulai.";
    } else if (category === "Sakit" && startIso < toIsoDate(minSickDate)) {
      errorMessage = `Sakit hanya bisa diajukan paling mundur ${state.set.back} hari. Hubungi HR untuk tanggal yang lebih lama.`;
    } else if (workingDays === 0) {
      errorMessage =
        "Rentang ini hanya berisi akhir pekan atau hari libur. Pilih hari kerja.";
    } else if (!reason) {
      errorMessage = "Tulis alasan agar pengajuan bisa diproses.";
    } else if (isOverlapping) {
      errorMessage = "Tanggal ini bertabrakan dengan pengajuan Anda yang lain.";
    } else if (
      leaveConfig &&
      type !== "Cuti tahunan" &&
      workingDays > leaveConfig.max
    ) {
      errorMessage = `${leaveConfig.n} maksimal ${leaveConfig.max} hari.`;
    } else if (
      type === "Cuti tahunan" &&
      workingDays > getAnnualLeaveBalance(user.id).remaining
    ) {
      errorMessage = `Sisa cuti tahunan Anda ${formatNumberId(getAnnualLeaveBalance(user.id).remaining)} hari, sedangkan pengajuan ini ${formatNumberId(workingDays)} hari.`;
    }

    $("#req-error").textContent = errorMessage;
    if (errorMessage) return;

    const flow = getApprovalFlow(user, category);
    state.reqs.push({
      id: Date.now().toString(36),
      emp: user.id,
      cat: category,
      type,
      start: startIso,
      end: endIso,
      half: halfDay,
      days: workingDays,
      reason,
      flow,
      stage: 0,
      status: "proses",
      log: [],
      created: toIsoDate(new Date()),
    });

    saveState();
    ["#req-start", "#req-end", "#req-reason"].forEach((sel) => {
      $(sel).value = "";
    });
    $("#req-halfday").value = "";

    const firstApprover =
      flow[0] === "head"
        ? `${getEmployeeById(user.head).name} (Head)`
        : STAGE_LABELS[flow[0]];

    $("#req-success").textContent = `Pengajuan terkirim ke ${firstApprover}.`;
    renderApp();
  }

  function handleRequestAction(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const reqId = button.dataset.id;
    const action = button.dataset.action;
    const currentUser = getEmployeeById(state.currentUserId);
    const req = state.reqs.find((item) => item.id === reqId);

    if (!req) return;

    if (action === "cancel") {
      state.reqs = state.reqs.filter((item) => item.id !== reqId);
    } else if (action === "reject-open") {
      state.rejectingId = reqId;
      state.rejectError = "";
    } else if (action === "reject-cancel") {
      state.rejectingId = null;
    } else if (canUserApprove(req, currentUser)) {
      let note = "";

      if (action === "reject-submit") {
        note = ($("#reject-note-input")?.value || "").trim();
        if (!note) {
          state.rejectError = "Tulis alasan penolakan.";
          renderApp();
          return;
        }
      } else if (action === "reject-quota") {
        note = "Jatah cuti habis.";
      }

      const isApproved = action === "approve";
      req.log.push(
        createApprovalLog(
          currentUser.id,
          req.flow[req.stage],
          isApproved ? "ok" : "no",
          note,
        ),
      );

      if (isApproved) {
        req.stage++;
        if (req.stage >= req.flow.length) req.status = "approved";
      } else {
        req.status = "rejected";
      }

      // Kirim notifikasi internal & antrean WhatsApp jika sudah final
      const summaryTitle = `${getRequestTitle(req)} ${formatDateRange(req.start, req.end)}`;
      const lastLog = req.log[req.log.length - 1];

      let noteText = "";
      if (req.status === "approved") {
        noteText = `Pengajuan ${summaryTitle} disetujui sepenuhnya.`;
      } else if (req.status === "rejected") {
        noteText = `Pengajuan ${summaryTitle} ditolak oleh ${lastLog.role} ${lastLog.by}${lastLog.note ? `: ${lastLog.note}` : "."}`;
      } else {
        noteText = `Pengajuan ${summaryTitle} disetujui ${lastLog.role} ${lastLog.by}, berlanjut ke ${STAGE_LABELS[req.flow[req.stage]]}.`;
      }

      state.notes.unshift({
        to: req.emp,
        read: false,
        at: lastLog.at,
        st: req.status,
        text: noteText,
      });

      if (req.status !== "proses") {
        const requester = getEmployeeById(req.emp);
        const tplKey = req.status === "approved" ? "approved" : "rejected";

        state.wa.unshift({
          id: `w${Date.now().toString(36)}`,
          to: req.emp,
          st: req.status,
          sent: false,
          at: lastLog.at,
          text: renderTemplate(getWaTemplates()[tplKey], {
            nama: requester.name,
            jenis: getRequestTitle(req),
            tanggal: formatDateRange(req.start, req.end),
            oleh: `${lastLog.role} ${lastLog.by}`,
            catatan: lastLog.note || "-",
          }),
        });
      }

      state.rejectingId = null;
    }

    saveState();
    renderApp();
  }

  function handleAddEmployee() {
    if (getEmployeeById(state.currentUserId).role !== "HR") return;

    const name = $("#emp-name").value.trim();
    const nik = $("#emp-nik").value.trim();
    const wa = $("#emp-wa").value.trim().replace(/[\s-]/g, "");
    const email = $("#emp-email").value.trim();
    const pos = $("#emp-position").value.trim();
    const role = $("#emp-role").value;
    const head = $("#emp-head").value;
    const quotaRaw = $("#emp-quota").value;
    const usedInitial = parseFloat($("#emp-used").value) || 0;

    $("#emp-success").textContent = "";

    let errorMessage = "";
    if (!name || !pos) {
      errorMessage = "Isi nama dan jabatan.";
    } else if (!nik) {
      errorMessage = "Isi NIK karyawan.";
    } else if (
      employees.some(
        (emp) => emp.nik && emp.nik.toLowerCase() === nik.toLowerCase(),
      )
    ) {
      errorMessage = "NIK ini sudah terdaftar.";
    } else if (!/^(\+62|62|0)8[0-9]{7,12}$/.test(wa)) {
      errorMessage = "Isi nomor WhatsApp yang valid, misalnya 081234567890.";
    } else if (email && email.indexOf("@") < 1) {
      errorMessage = "Email tidak valid. Kosongkan jika tidak ada.";
    } else if (role !== "Direksi" && !head) {
      errorMessage = "Pilih Head.";
    } else if (quotaRaw !== "" && !(parseFloat(quotaRaw) >= 0)) {
      errorMessage = "Jatah cuti tidak valid.";
    }

    $("#emp-error").textContent = errorMessage;
    if (errorMessage) return;

    const newEmployee = {
      id: `x${Date.now().toString(36)}`,
      name,
      nik,
      wa,
      email,
      role,
      pos,
      head: role === "Direksi" ? null : head,
      join: $("#emp-join").value,
      used0: usedInitial,
    };

    employees.push(newEmployee);
    state.extra.push(newEmployee);
    if (quotaRaw !== "") {
      state.set.quotas[newEmployee.id] = parseFloat(quotaRaw);
    }

    const headName = newEmployee.head
      ? getEmployeeById(newEmployee.head).name
      : "-";
    addAuditLog(`Karyawan ${name} (${role}, Head ${headName}) ditambahkan`);

    [
      "#emp-name",
      "#emp-nik",
      "#emp-wa",
      "#emp-email",
      "#emp-position",
      "#emp-join",
      "#emp-quota",
    ].forEach((sel) => {
      $(sel).value = "";
    });
    $("#emp-used").value = "0";
    $("#emp-success").textContent = `${name} berhasil didaftarkan.`;

    saveState();
    renderApp();
  }

  /* ==========================================================================
     9. INISIALISASI EVENT LISTENER & BOOTSTRAP APLIKASI
     ========================================================================== */
  // Ganti user aktif & navigasi tab
  $("#current-user-select").addEventListener("change", function () {
    state.currentUserId = this.value;
    state.activeTab = "mine";
    state.rejectingId = null;
    $("#req-error").textContent = "";
    $("#req-success").textContent = "";
    renderApp();
  });

  document.querySelectorAll(".tab-nav button[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeTab = btn.dataset.tab;
      renderApp();
    });
  });

  // Form pengajuan ketidakhadiran
  [
    "#req-category",
    "#req-type",
    "#req-start",
    "#req-end",
    "#req-halfday",
  ].forEach((sel) => {
    $(sel).addEventListener("change", updateRequestPreview);
  });
  $("#submit-req-btn").addEventListener("click", handleSubmitRequest);
  $("#my-requests-list").addEventListener("click", handleRequestAction);
  $("#actions-list").addEventListener("click", handleRequestAction);

  // Notifikasi
  $("#mark-notes-read-btn").addEventListener("click", () => {
    state.notes.forEach((note) => {
      if (note.to === state.currentUserId) note.read = true;
    });
    saveState();
    renderApp();
  });

  // Data Karyawan
  $("#emp-role").addEventListener("change", renderEmployeeDirectory);
  $("#add-emp-btn").addEventListener("click", handleAddEmployee);
  $("#view-employees").addEventListener("change", (ev) => {
    const select = ev.target;
    if (
      !select.hasAttribute("data-head-select") ||
      getEmployeeById(state.currentUserId).role !== "HR"
    )
      return;

    const emp = getEmployeeById(select.dataset.headSelect);
    const oldHeadName = emp.head ? getEmployeeById(emp.head).name : "-";
    emp.head = select.value;
    state.heads[emp.id] = select.value;

    addAuditLog(
      `Head ${emp.name} diubah dari ${oldHeadName} ke ${getEmployeeById(select.value).name}`,
    );
    saveState();
    renderApp();
  });

  // Antrean WhatsApp
  $("#view-whatsapp").addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-wa-sent]");
    if (!btn || getEmployeeById(state.currentUserId).role !== "HR") return;

    const item = state.wa.find((w) => w.id === btn.dataset.waSent);
    if (item) item.sent = true;

    saveState();
    renderApp();
  });

  // Laporan, Ekspor CSV & Cetak Formulir
  $("#report-month").addEventListener("change", renderApp);
  $("#export-csv-btn").addEventListener("click", () => {
    const quoteCell = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const headers = [
      "Nama",
      "Jabatan",
      "Cuti",
      "Izin",
      "Sakit",
      "Total tidak hadir",
      "WFH (hadir)",
      "Sisa cuti tahunan",
    ];
    const csvContent = `\ufeff${[headers, ...latestCsvRows].map((row) => row.map(quoteCell).join(",")).join("\r\n")}`;

    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([csvContent], { type: "text/csv;charset=utf-8" }),
    );
    link.download = `laporan-ketidakhadiran-${$("#report-month").value || "bulan"}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  });

  $("#transactions-tbody").addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-open-form]");
    if (!btn || getEmployeeById(state.currentUserId).role !== "HR") return;
    state.selectedFormId = btn.dataset.openForm;
    renderApp();
  });

  $("#print-form-view").addEventListener("click", (ev) => {
    if (ev.target.id === "close-print-form-btn") {
      state.selectedFormId = null;
      renderApp();
    } else if (ev.target.id === "trigger-print-btn") {
      window.print();
    }
  });

  // Pengaturan HR (Perubahan Input & Tombol)
  $("#view-settings").addEventListener("change", (ev) => {
    if (getEmployeeById(state.currentUserId).role !== "HR") return;

    const target = ev.target;
    const settings = state.set;
    const numVal = parseFloat(target.value);

    if (target.id === "set-hr-delegation") {
      settings.deleg = target.checked;
      addAuditLog(
        `Persetujuan akhir cuti oleh HR ${target.checked ? "diaktifkan" : "dinonaktifkan"}`,
      );
    } else if (target.id === "set-wfh-conditions") {
      const lines = target.value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (lines.length > 0) {
        settings.wc = lines;
        addAuditLog("Daftar kondisi WFH diubah");
      }
    } else if (
      target.id === "tpl-wa-approved" ||
      target.id === "tpl-wa-rejected"
    ) {
      const templates = getWaTemplates();
      const key = target.id === "tpl-wa-approved" ? "approved" : "rejected";
      templates[key] = target.value.trim() || templates[key];
      addAuditLog(
        `Teks pesan WhatsApp (${key === "approved" ? "disetujui" : "ditolak"}) diubah`,
      );
    } else if (target.id === "set-default-quota" && numVal >= 0) {
      addAuditLog(
        `Jatah default ${formatNumberId(settings.quota)} menjadi ${formatNumberId(numVal)} hari`,
      );
      settings.quota = numVal;
    } else if (
      target.id === "set-sick-backdate" &&
      numVal >= 0 &&
      numVal <= 30
    ) {
      const rounded = Math.round(numVal);
      addAuditLog(
        `Batas mundur sakit ${settings.back} menjadi ${rounded} hari`,
      );
      settings.back = rounded;
    } else if (target.hasAttribute("data-emp-quota") && numVal >= 0) {
      const empId = target.dataset.empQuota;
      addAuditLog(
        `Jatah ${getEmployeeById(empId).name} ${formatNumberId(getEmployeeQuota(empId))} menjadi ${formatNumberId(numVal)} hari`,
      );
      settings.quotas[empId] = numVal;
    } else if (target.hasAttribute("data-leave-max") && numVal >= 1) {
      const leaveObj = settings.jc[Number(target.dataset.leaveMax)];
      addAuditLog(
        `Maksimal ${leaveObj.n} ${leaveObj.max} menjadi ${numVal} hari`,
      );
      leaveObj.max = numVal;
    }

    saveState();
    renderApp();
  });

  $("#view-settings").addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-setting-action]");
    if (!btn || getEmployeeById(state.currentUserId).role !== "HR") return;

    const action = btn.dataset.settingAction;
    const settings = state.set;
    const index = Number(btn.dataset.index);
    $("#set-error").textContent = "";

    if (action === "delete-leave-type") {
      addAuditLog(`Jenis cuti ${settings.jc[index].n} dihapus`);
      settings.jc.splice(index, 1);
    } else if (action === "delete-holiday") {
      addAuditLog(
        `Libur ${settings.hol[index].n} (${formatDisplayDate(settings.hol[index].d)}) dihapus`,
      );
      settings.hol.splice(index, 1);
    } else if (action === "add-leave-type") {
      const name = $("#new-leave-name").value.trim();
      const maxDays = parseFloat($("#new-leave-max").value);
      const isDuplicate = settings.jc.some(
        (item) => item.n.toLowerCase() === name.toLowerCase(),
      );

      if (!name || !(maxDays >= 1) || isDuplicate) {
        $("#set-error").textContent =
          "Isi nama jenis cuti yang belum ada dan maksimal hari minimal 1.";
        return;
      }

      settings.jc.push({ n: name, max: maxDays });
      addAuditLog(`Jenis cuti ${name} ditambahkan, maksimal ${maxDays} hari`);
      $("#new-leave-name").value = "";
      $("#new-leave-max").value = "";
    } else if (action === "add-holiday") {
      const dateIso = $("#new-holiday-date").value;
      const name = $("#new-holiday-name").value.trim();
      const isDuplicate = settings.hol.some((item) => item.d === dateIso);

      if (!dateIso || !name || isDuplicate) {
        $("#set-error").textContent =
          "Isi tanggal yang belum terdaftar dan nama libur.";
        return;
      }

      settings.hol.push({ d: dateIso, n: name });
      settings.hol.sort((a, b) => a.d.localeCompare(b.d));
      addAuditLog(`Libur ${name} (${formatDisplayDate(dateIso)}) ditambahkan`);
      $("#new-holiday-date").value = "";
      $("#new-holiday-name").value = "";
    }

    saveState();
    renderApp();
  });

  // Tombol Reset Data Contoh (Konfirmasi 2x klik)
  let isResetArmed = false;
  let resetTimer = null;

  $("#reset-demo-btn").addEventListener("click", function () {
    if (!isResetArmed) {
      isResetArmed = true;
      this.textContent = "Klik lagi untuk mengembalikan";
      resetTimer = setTimeout(() => {
        isResetArmed = false;
        this.textContent = "Kembalikan data contoh";
      }, 4000);
      return;
    }

    clearTimeout(resetTimer);
    isResetArmed = false;
    this.textContent = "Kembalikan data contoh";

    state.reqs = createSeedRequests();
    state.notes = createDefaultNotes();
    state.wa = createDefaultWaQueue();
    state.selectedFormId = null;
    state.set = createDefaultSettings();
    state.slog = [];
    state.extra = [];
    state.heads = {};
    state.currentUserId = "e1";
    state.rejectingId = null;

    employees.length = BASE_EMPLOYEE_COUNT;
    employees.forEach((emp) => {
      emp.head = BASE_HEAD_MAP[emp.id];
    });

    saveState();
    renderApp();
  });

  // Jalankan render pertama kali
  renderApp();
})();
