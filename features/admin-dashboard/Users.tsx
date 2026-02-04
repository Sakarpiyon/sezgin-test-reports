"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  createUser,
  getUsers,
  updateUser,
  type AdminUser,
  type UserRole,
} from "@/services/users/usersService";
import { getBrands, type Brand } from "@/services/brands/brandsService";

type UserStatus = "Aktif" | "Pasif";

type UserFormState = {
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  companyName: string;
  phone: string;
  brandIds: string[];
  password: string;
};

const defaultFormState: UserFormState = {
  name: "",
  email: "",
  role: "test_officer",
  status: "Aktif",
  companyName: "",
  phone: "",
  brandIds: [],
  password: "",
};

type SortKey = "name" | "email" | "role" | "companyName" | "phone";
type SortDirection = "asc" | "desc";

const roleLabel = (role: UserRole) =>
  role === "admin" ? "Admin" : "Test Yetkilisi";

const isValidUserId = (value?: string | null) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );

const generateStrongPassword = () => {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const numbers = "23456789";
  const symbols = "!@#$%&*?_";
  const all = upper + lower + numbers + symbols;
  const pick = (source: string) => source[Math.floor(Math.random() * source.length)];
  const chars = [pick(upper), pick(lower), pick(numbers), pick(symbols)];
  while (chars.length < 12) {
    chars.push(pick(all));
  }
  return chars.sort(() => Math.random() - 0.5).join("");
};

export function Users() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<UserFormState>(defaultFormState);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | UserStatus>("all");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
    const [brandFilter, setBrandFilter] = useState<"all" | "full" | string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordSuggestion, setPasswordSuggestion] = useState("");
    const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    | {
      user: AdminUser;
      action: "activate" | "deactivate";
    }
    | null
  >(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const isEditing = useMemo(() => editingId !== null, [editingId]);

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      try {
        const [userList, brandList] = await Promise.all([
          getUsers(),
          getBrands(),
        ]);
        if (!isMounted) return;
        setUsers(userList);
        setBrands(brandList);
      } catch (err) {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : "Yükleme başarısız");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setPasswordSuggestion(generateStrongPassword());
      setShowPassword(false);
        setInfoMessage(null);
    }
  }, [isOpen]);

  const openForCreate = () => {
    setEditingId(null);
    setForm(defaultFormState);
      setInfoMessage(null);
    setIsOpen(true);
  };

  const openForEdit = (user: AdminUser) => {
    if (!isValidUserId(user.id)) {
      setError("Geçersiz kullanıcı kimliği.");
      return;
    }
      setInfoMessage(null);
    setEditingId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.active ? "Aktif" : "Pasif",
      companyName: user.companyName,
      phone: user.phone,
      brandIds: user.brandIds,
      password: "",
    });
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
    setEditingId(null);
    setForm(defaultFormState);
      setInfoMessage(null);
  };

  const reloadUsers = async () => {
    const list = await getUsers();
    setUsers(list);
  };

  const handleSave = async () => {
    setError(null);
      setInfoMessage(null);
      if (!form.name.trim() || !form.email.trim() || !form.phone.trim() || !form.role) {
          setError("Ad Soyad, E-posta, Telefon ve Rol zorunludur.");
          return;
      }
    const payload = {
      name: form.name,
      email: form.email,
      role: form.role,
      active: form.status === "Aktif",
      companyName: form.companyName,
      phone: form.phone,
      brandIds: form.brandIds,
      password: form.password || undefined,
    };

    try {
      if (isEditing && editingId && isValidUserId(editingId)) {
        await updateUser(editingId, payload);
      } else if (isEditing) {
        setError("Geçersiz kullanıcı kimliği.");
        return;
      } else {
        await createUser(payload);
      }
      await reloadUsers();
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydetme başarısız");
    }
  };

  const requestStatusChange = (
    user: AdminUser,
    action: "activate" | "deactivate"
  ) => {
    if (!isValidUserId(user.id)) {
      setError("Geçersiz kullanıcı kimliği.");
      return;
    }
    setError(null);
    setConfirmError(null);
    setConfirmAction({ user, action });
  };

  const normalizeUpdateError = (err: unknown) => {
    const message = err instanceof Error ? err.message : "Güncelleme başarısız";
    if (message.includes("record \"new\" has no field \"id\"")) {
      return "Pasife alma sırasında veritabanı tetikleyicisinde id alanı bulunamadı. user_profiles tetikleyicisini kontrol edin.";
    }
    return message;
  };

  const confirmStatusChange = async () => {
    if (!confirmAction) return;
    try {
      await updateUser(confirmAction.user.id, {
        active: confirmAction.action === "activate",
      });
      await reloadUsers();
      setInfoMessage(
        confirmAction.action === "activate"
          ? "Kullanıcı aktife alındı."
          : "Kullanıcı pasife alındı."
      );
      setConfirmAction(null);
    } catch (err) {
      const message = normalizeUpdateError(err);
      setConfirmError(message);
    }
  };

  const handleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDirection("asc");
  };

  const visibleUsers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const filtered = users.filter((user) => {
      const matchesSearch =
        !normalizedSearch ||
        user.name.toLowerCase().includes(normalizedSearch) ||
        user.email.toLowerCase().includes(normalizedSearch) ||
        user.companyName.toLowerCase().includes(normalizedSearch) ||
        user.phone.toLowerCase().includes(normalizedSearch);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "Aktif" ? user.active : !user.active);
      const matchesRole = roleFilter === "all" || user.role === roleFilter;
        const matchesBrand =
            brandFilter === "all"
                ? true
                : brandFilter === "full"
                    ? user.brandIds.length === 0
                    : user.brandIds.includes(brandFilter);
        return matchesSearch && matchesStatus && matchesRole && matchesBrand;
    });

    return [...filtered].sort((first, second) => {
      const firstValue = String(first[sortKey] ?? "").toLowerCase();
      const secondValue = String(second[sortKey] ?? "").toLowerCase();
      if (firstValue === secondValue) return 0;
      const order = firstValue > secondValue ? 1 : -1;
      return sortDirection === "asc" ? order : -order;
    });
  }, [users, search, statusFilter, roleFilter, brandFilter, sortKey, sortDirection]);

  const brandLabelMap = useMemo(
    () => new Map(brands.map((brand) => [brand.id, brand.name])),
    [brands]
  );

  const sortIndicator = (key: SortKey) =>
    sortKey === key ? (sortDirection === "asc" ? "↑" : "↓") : "";

  const handleExportUsers = () => {
    const rows = visibleUsers.map((user) => ({
      "Ad Soyad": user.name || "",
      "E-posta": user.email || "",
      "Rol": roleLabel(user.role),
      "Firma": user.companyName || "",
      "Telefon": user.phone || "",
      "Markalar": user.brandIds.length
        ? user.brandIds.map((id) => brandLabelMap.get(id) ?? id).join(", ")
        : "Tüm Markalar",
      "Durum": user.active ? "Aktif" : "Pasif",
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Kullanıcılar");
    const date = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `kullanicilar-${date}.xlsx`);
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Kullanıcılar</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Kullanıcı listesi ve temel işlemler.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportUsers}
            className="inline-flex items-center justify-center rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Excel'e İndir
          </button>
          <button
            type="button"
            onClick={openForCreate}
            className="inline-flex items-center justify-center rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            Yeni Kullanıcı
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200">
          {error}
        </div>
      )}

          {infoMessage && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-900/30 dark:text-emerald-200">
                  {infoMessage}
              </div>
          )}

          <div className="grid gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Arama
          </label>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Ad Soyad, e-posta, firma, telefon"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Durum
          </label>
          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as "all" | UserStatus)
            }
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
          >
            <option value="all">Tümü</option>
            <option value="Aktif">Aktif</option>
            <option value="Pasif">Pasif</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Rol
          </label>
          <select
            value={roleFilter}
            onChange={(event) =>
              setRoleFilter(event.target.value as "all" | UserRole)
            }
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
          >
            <option value="all">Tümü</option>
            <option value="admin">Admin</option>
            <option value="test_officer">Test Yetkilisi</option>
          </select>
        </div>
              <div className="space-y-1">
                  <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      Marka Yetkisi
                  </label>
                  <select
                      value={brandFilter}
                      onChange={(event) => setBrandFilter(event.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                  >
                      <option value="all">Tümü</option>
                      <option value="full">Tüm Markalar</option>
                      {brands.map((brand) => (
                          <option key={brand.id} value={brand.id}>
                              {brand.name}
                          </option>
                      ))}
                  </select>
              </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("name")}
                    className="inline-flex items-center gap-2"
                  >
                    Ad Soyad {sortIndicator("name")}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("email")}
                    className="inline-flex items-center gap-2"
                  >
                    E-posta {sortIndicator("email")}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("role")}
                    className="inline-flex items-center gap-2"
                  >
                    Rol {sortIndicator("role")}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("companyName")}
                    className="inline-flex items-center gap-2"
                  >
                    Firma {sortIndicator("companyName")}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("phone")}
                    className="inline-flex items-center gap-2"
                  >
                    Telefon {sortIndicator("phone")}
                  </button>
                </th>
                <th className="px-4 py-3">Markalar</th>
                <th className="px-4 py-3">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {isLoading ? (
                <tr>
                  <td className="px-4 py-6 text-sm text-zinc-500" colSpan={7}>
                    Yükleniyor...
                  </td>
                </tr>
              ) : (
                visibleUsers.map((user) => (
                  <tr
                    key={user.id}
                    className="hover:bg-zinc-50 dark:hover:bg-zinc-950"
                  >
                    <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                      {user.name || "-"}
                    </td>
                    <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                      {user.email}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                        {roleLabel(user.role)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                      {user.companyName || "-"}
                    </td>
                    <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                      {user.phone || "-"}
                    </td>
                    <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                      {user.brandIds.length
                        ? user.brandIds
                            .map((id) => brandLabelMap.get(id) ?? id)
                            .join(", ")
                        : "Tüm Markalar"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => openForEdit(user)}
                            title="Düzenle"
                            aria-label="Düzenle"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                            <svg
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M12 20h9" />
                              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                            </svg>
                          </button>
                        {user.active ? (
                          <>
                            <button
                              type="button"
                              onClick={() => requestStatusChange(user, "deactivate")}
                              title="Pasife Al"
                              aria-label="Pasife Al"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-900/60 dark:text-amber-200 dark:hover:bg-amber-900/30"
                            >
                              <svg
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <rect x="6" y="4" width="4" height="16" />
                                <rect x="14" y="4" width="4" height="16" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              onClick={() => requestStatusChange(user, "deactivate")}
                              title="Sil (Pasife Al)"
                              aria-label="Sil (Pasife Al)"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-900/30"
                            >
                              <svg
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M3 6h18" />
                                <path d="M8 6V4h8v2" />
                                <path d="M19 6l-1 14H6L5 6" />
                                <path d="M10 11v6" />
                                <path d="M14 11v6" />
                              </svg>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => requestStatusChange(user, "activate")}
                              title="Aktife Al"
                              aria-label="Aktife Al"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-200 dark:hover:bg-emerald-900/30"
                            >
                              <svg
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <polygon points="5 3 19 12 5 21 5 3" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              disabled
                              title="Silme yok (pasif)"
                              aria-label="Silme yok (pasif)"
                              className="inline-flex h-8 w-8 cursor-not-allowed items-center justify-center rounded-md border border-red-200 text-red-300 opacity-50 dark:border-red-900/60 dark:text-red-900/60"
                            >
                              <svg
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M3 6h18" />
                                <path d="M8 6V4h8v2" />
                                <path d="M19 6l-1 14H6L5 6" />
                                <path d="M10 11v6" />
                                <path d="M14 11v6" />
                              </svg>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold">
                  {isEditing ? "Kullanıcı Düzenle" : "Yeni Kullanıcı"}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Kullanıcı ve yetki bilgilerini girin.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                ✕
              </button>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <label className="text-sm font-medium">Ad Soyad</label>
                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, name: event.target.value }))
                  }
                  placeholder="Ad Soyad"
                                  required
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">E-posta</label>
                <input
                  value={form.email}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, email: event.target.value }))
                  }
                  placeholder="ornek@firma.com"
                  type="email"
                                  required
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Firma Adı</label>
                <input
                  value={form.companyName}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      companyName: event.target.value,
                    }))
                  }
                  placeholder="Firma Adı"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Telefon</label>
                <input
                  value={form.phone}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, phone: event.target.value }))
                  }
                  placeholder="+90 5xx xxx xx xx"
                  name="phone"
                  inputMode="tel"
                  autoComplete="tel"
                                  required
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Rol</label>
                <select
                  value={form.role}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      role: event.target.value as UserRole,
                    }))
                  }
                                  required
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                >
                  <option value="admin">Admin</option>
                  <option value="test_officer">Test Yetkilisi</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Durum</label>
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      status: event.target.value as UserStatus,
                    }))
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Pasif">Pasif</option>
                </select>
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-sm font-medium">Marka Yetkileri</label>
                <div className="flex flex-wrap gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                  <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                    <input
                      type="checkbox"
                      checked={form.brandIds.length === 0}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          brandIds: event.target.checked ? [] : prev.brandIds,
                        }))
                      }
                    />
                    Tüm Markalar
                  </label>
                  {brands.map((brand) => (
                    <label
                      key={brand.id}
                      className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200"
                    >
                      <input
                        type="checkbox"
                        checked={form.brandIds.includes(brand.id)}
                        onChange={(event) =>
                          setForm((prev) => {
                            const set = new Set(prev.brandIds);
                            if (event.target.checked) {
                              set.add(brand.id);
                            } else {
                              set.delete(brand.id);
                            }
                            return { ...prev, brandIds: Array.from(set) };
                          })
                        }
                      />
                      {brand.name}
                    </label>
                  ))}
                </div>
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-sm font-medium">
                  {isEditing ? "Yeni Şifre (opsiyonel)" : "Geçici Şifre"}
                </label>
                <div className="relative">
                  <input
                    value={form.password}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, password: event.target.value }))
                    }
                    type={showPassword ? "text" : "password"}
                    placeholder={
                      isEditing
                        ? "********"
                        : passwordSuggestion || "Geçici şifre"
                    }
                    name="new-password"
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 pr-20 text-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-400 dark:focus:ring-zinc-800"
                  />
                  <div className="absolute inset-y-0 right-2 flex items-center gap-2">
                    {form.password.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        title={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                        aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <svg
                          aria-hidden="true"
                          className="h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>
                    )}
                    <button
                      type="button"
                      title="Şifreyi e-posta ile gönder (yakında)"
                      aria-label="Şifreyi e-posta ile gönder (yakında)"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <svg
                        aria-hidden="true"
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M22 2 11 13" />
                        <path d="M22 2 15 22 11 13 2 9 22 2" />
                      </svg>
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>Güçlü şifre önerisi:</span>
                  <button
                    type="button"
                                      onClick={async () => {
                                          const next = passwordSuggestion || generateStrongPassword();
                                          setForm((prev) => ({ ...prev, password: next }));
                                          try {
                                              await navigator.clipboard.writeText(next);
                                              setInfoMessage("Şifre panoya kopyalandı.");
                                          } catch {
                                              setInfoMessage("Şifre alanına yerleştirildi.");
                                          }
                                      }}
                                      title="Öneriyi şifre alanına yerleştir ve panoya kopyala"
                                      aria-label="Öneriyi şifre alanına yerleştir ve panoya kopyala"
                    className="rounded-md border border-zinc-200 px-2 py-0.5 font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    {passwordSuggestion}
                  </button>
                                  <button
                                      type="button"
                                      onClick={() => setPasswordSuggestion(generateStrongPassword())}
                                      title="Öneriyi yenile"
                                      aria-label="Öneriyi yenile"
                                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                  >
                                      <svg
                                          aria-hidden="true"
                                          className="h-3.5 w-3.5"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                      >
                                          <path d="M21 12a9 9 0 1 1-3-6.7" />
                                          <path d="M21 3v6h-6" />
                                      </svg>
                                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
              >
                {isEditing ? "Kaydet" : "Ekle"}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold">
                  {confirmAction.action === "activate"
                    ? "Kullanıcı Aktife Al"
                    : "Kullanıcı Pasife Al"}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {confirmAction.user.name || confirmAction.user.email} kullanıcısı
                  {confirmAction.action === "activate"
                    ? " tekrar giriş yapabilir hale gelir."
                    : " pasife alınır ve giriş yapamaz."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                ✕
              </button>
            </div>

            {confirmError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
                {confirmError}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={confirmStatusChange}
                className={
                  confirmAction.action === "activate"
                    ? "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
                    : "rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-400"
                }
              >
                {confirmAction.action === "activate" ? "Aktife Al" : "Pasife Al"}
              </button>
            </div>
          </div>
        </div>
      )}

    </section>
  );
}
