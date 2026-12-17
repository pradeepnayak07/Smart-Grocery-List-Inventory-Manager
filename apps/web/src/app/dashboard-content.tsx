import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import LogoutButton from "../components/logout-button";
import CreateHouseholdForm from "../components/create-household-form";

type User = {
  userId: string;
  email: string;
};

type Household = {
  id: string;
  name: string;
  _count?: {
    members?: number;
    inventoryItems?: number;
    groceryLists?: number;
  };
};

type InventoryItem = {
  id: string;
  minimumStock: number | string;
  targetStock: number | string;
  totalQuantity: number | string;
  product?: {
    name?: string;
    category?: { name?: string } | null;
  };
  lots?: {
    quantity: number | string;
    unit?: string;
    expiresAt?: string | null;
  }[];
};

type ExpiringItem = {
  id: string;
  expiresAt: string | null;
  expiryStatus: string;
  inventoryItem?: {
    product?: { name?: string };
  };
};

type GroceryList = {
  id: string;
  name: string;
  status: string;
  updatedAt: string;
  _count?: { items?: number };
};

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  createdAt: string;
  readAt: string | null;
};

type NotificationResponse = {
  unreadCount: number;
  total: number;
  notifications: Notification[];
};

async function apiGet<T>(
  endpoint: string,
  token: string,
): Promise<T | null> {
  try {
    const baseUrl = process.env.API_BASE_URL;

    if (!baseUrl) {
      return null;
    }

    const response = await fetch(
      `${baseUrl.replace(/\/$/, "")}${endpoint}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function formatDate(value?: string | null) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getExpiryText(value?: string | null) {
  if (!value) return "Expiry date unavailable";

  const expiry = new Date(value);
  if (Number.isNaN(expiry.getTime())) {
    return "Expiry date unavailable";
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiryDay = new Date(expiry);
  expiryDay.setHours(0, 0, 0, 0);

  const days = Math.ceil(
    (expiryDay.getTime() - today.getTime()) / 86400000,
  );

  if (days < 0) return "Expired";
  if (days === 0) return "Expires today";
  if (days === 1) return "Expires tomorrow";

  return `Expires in ${days} days`;
}

function getRelativeDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Recently";

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) {
    return "Today";
  }

  if (date.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  }

  return formatDate(value);
}

export default async function Home() {
  const cookieStore = await cookies();
  const token = cookieStore.get("accessToken")?.value;

  if (!token) {
    redirect("/login");
  }

  const profileResponse = await fetch(
    `${process.env.API_BASE_URL}/auth/profile`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    },
  );

  if (!profileResponse.ok) {
    redirect("/login");
  }

  const profileData = await profileResponse.json();
  const user = profileData.user as User;

  if (!user?.userId || !user?.email) {
    redirect("/login");
  }

  const households =
    (await apiGet<Household[]>("/households", token)) ?? [];

  const household = households[0] ?? null;

  let inventory: InventoryItem[] = [];
  let expiringItems: ExpiringItem[] = [];
  let groceryLists: GroceryList[] = [];
  let notificationData: NotificationResponse = {
    unreadCount: 0,
    total: 0,
    notifications: [],
  };

  if (household) {
    const householdId = encodeURIComponent(household.id);

    const [
      inventoryResult,
      expiringResult,
      listsResult,
      notificationsResult,
    ] = await Promise.all([
      apiGet<InventoryItem[]>(
        `/inventory?householdId=${householdId}`,
        token,
      ),
      apiGet<ExpiringItem[]>(
        `/inventory/expiring?householdId=${householdId}&days=7`,
        token,
      ),
      apiGet<any>(
        `/grocery-lists?householdId=${householdId}`,
        token,
      ),
      apiGet<NotificationResponse>(
        `/notifications?householdId=${householdId}`,
        token,
      ),
    ]);

    inventory = inventoryResult ?? [];
    expiringItems = expiringResult ?? [];
    const listPayload: any = listsResult;
    groceryLists = Array.isArray(listPayload)
      ? listPayload
      : Array.isArray(listPayload?.groceryLists)
        ? listPayload.groceryLists
        : Array.isArray(listPayload?.lists)
          ? listPayload.lists
          : Array.isArray(listPayload?.data)
            ? listPayload.data
            : Array.isArray(listPayload?.items)
              ? listPayload.items
              : [];
    notificationData = notificationsResult ?? notificationData;
  }

  const userInitial = user.email.charAt(0).toUpperCase();

  const lowStockItems = inventory.filter(
    (item) =>
      Number(item.totalQuantity) <= Number(item.minimumStock),
  );

  const activeLists = groceryLists.filter(
    (list) => list.status === "ACTIVE",
  );

  const recentNotifications = notificationData.notifications.slice(0, 5);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a href="#overview" className="brand">
          <span className="brand-mark">✳</span>
          <span>
            <strong>Smart Grocery</strong>
            <small>MANAGER</small>
          </span>
        </a>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          <a href="#overview" className="nav-link active">
            <span className="nav-icon">⌂</span>
            Overview
          </a>
          <a href="/inventory" className="nav-link">
            <span className="nav-icon">▦</span>
            Inventory
          </a>
          <a href="/grocery-lists" className="nav-link">
            <span className="nav-icon">🛒</span>
            Grocery Lists
          </a>
          <a href="#expiry" className="nav-link">
            <span className="nav-icon">▧</span>
            Expiry Reminders
          </a>
          <a href="#notifications" className="nav-link">
            <span className="nav-icon">♧</span>
            Notifications
            {notificationData.unreadCount > 0 && (
              <span className="notification-dot" />
            )}
          </a>
        </nav>

        <div className="workspace-label household-label">HOUSEHOLD</div>

        <a href="#overview" className="nav-link">
          <span className="nav-icon">♙</span>
          {household?.name ?? "No household"}
        </a>

        <div className="sidebar-bottom">
          <div className="help-card">
            <span className="help-icon">✦</span>
            <strong>Stay organized!</strong>
            <p>
              Keep your household inventory fresh and up to date.
            </p>
          </div>

          <div className="profile">
            <div className="avatar">{userInitial}</div>
            <div className="profile-info">
              <strong>{user.email}</strong>
              <small>Household member</small>
            </div>
            <form method="POST" action="/api/auth/logout">
              <button
                type="submit"
                className="profile-menu"
                aria-label="Logout"
                title="Logout"
                style={{
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  color: "#dc5555",
                  fontWeight: 700,
                }}
              >
                Logout
              </button>
            </form>
          </div>
        </div>
      </aside>

      <section className="main-area" id="overview">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>Overview</strong>
          </div>

          <div className="topbar-actions">
            <span className="today-label">
              {household?.name ?? "Household overview"}
            </span>

            <a
              className="notification-button"
              href="#notifications"
              aria-label="Notifications"
            >
              ♧
              {notificationData.unreadCount > 0 && <i />}
            </a>

            <div className="top-avatar">{userInitial}</div>
            <LogoutButton />
          </div>
        </header>

        <div className="dashboard-content">
          <section className="welcome-section">
            <div>
              <p className="eyebrow">HOUSEHOLD OVERVIEW</p>
              <h1>Good to see you! <span>👋</span></h1>
              <p className="welcome-subtitle">
                Here&apos;s what&apos;s happening with your groceries today.
              </p>
            </div>

            <a href="/grocery-lists" className="primary-button">
              <span>＋</span> View grocery lists
            </a>
          </section>

          {!household && <CreateHouseholdForm />}
          {!household && (
            <article className="panel" style={{ marginBottom: 24 }}>
              <div className="panel-heading">
                <div>
                  <h2>No household found</h2>
                  <p>
                    Create or join a household to start managing inventory,
                    grocery lists and expiry reminders.
                  </p>
                </div>
              </div>
            </article>
          )}

          <section className="stats-grid" aria-label="Inventory summary">
            <article className="stat-card">
              <div className="stat-icon green">▦</div>
              <p>Total Products</p>
              <div className="stat-value">{inventory.length}</div>
              <small>Products in your inventory</small>
            </article>

            <article className="stat-card">
              <div className="stat-icon orange">↓</div>
              <p>Low Stock Items</p>
              <div className="stat-value">{lowStockItems.length}</div>
              <small>Items need restocking</small>
            </article>

            <article className="stat-card">
              <div className="stat-icon red">◷</div>
              <p>Expiring Soon</p>
              <div className="stat-value">{expiringItems.length}</div>
              <small>Expired or expiring within 7 days</small>
            </article>

            <article className="stat-card">
              <div className="stat-icon blue">🛒</div>
              <p>Active Lists</p>
              <div className="stat-value">{activeLists.length}</div>
              <small>Grocery lists in progress</small>
            </article>
          </section>

          <section className="content-grid">
            <article className="panel inventory-panel" id="inventory">
              <div className="panel-heading">
                <div>
                  <h2>Inventory overview</h2>
                  <p>A quick look at your household stock</p>
                </div>
                <a href="/inventory" className="text-link">
                  Inventory <span>→</span>
                </a>
              </div>

              <div className="inventory-table">
                <div className="table-header">
                  <span>PRODUCT</span>
                  <span>QUANTITY</span>
                  <span>STATUS</span>
                </div>

                {inventory.length === 0 ? (
                  <p style={{ padding: 20 }}>
                    No inventory products found.
                  </p>
                ) : (
                  inventory.slice(0, 6).map((item) => {
                    const isLow =
                      Number(item.totalQuantity) <=
                      Number(item.minimumStock);

                    const unit = item.lots?.[0]?.unit ?? "";

                    return (
                      <div className="inventory-row" key={item.id}>
                        <div className="product-cell">
                          <span className="product-emoji">🛍️</span>
                          <span>
                            <strong>
                              {item.product?.name ?? "Unnamed product"}
                            </strong>
                            <small>
                              {item.product?.category?.name ?? "Uncategorized"}
                            </small>
                          </span>
                        </div>

                        <span className="quantity">
                          {Number(item.totalQuantity)} {unit}
                        </span>

                        <span
                          className={`status ${
                            isLow ? "orange" : "green"
                          }`}
                        >
                          <i />
                          {isLow ? "Low stock" : "In stock"}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </article>

            <article className="panel expiry-panel" id="expiry">
              <div className="panel-heading">
                <div>
                  <h2>Expiry reminders</h2>
                  <p>Items that need your attention</p>
                </div>
                <span className="warning-count">
                  {expiringItems.length}
                </span>
              </div>

              {expiringItems.length === 0 ? (
                <p style={{ padding: 16 }}>
                  No expired or soon-to-expire items found.
                </p>
              ) : (
                expiringItems.slice(0, 5).map((item) => (
                  <div className="expiry-alert" key={item.id}>
                    <span className="expiry-emoji">⚠️</span>
                    <div>
                      <strong>
                        {item.inventoryItem?.product?.name ??
                          "Unknown product"}
                      </strong>
                      <small>{getExpiryText(item.expiresAt)}</small>
                    </div>
                    <span
                      className={`expiry-tag ${
                        item.expiryStatus === "EXPIRED" ? "urgent" : ""
                      }`}
                    >
                      {item.expiryStatus === "EXPIRED"
                        ? "Expired"
                        : "Soon"}
                    </span>
                  </div>
                ))
              )}

              <a href="#expiry" className="expiry-link">
                View expiry reminders →
              </a>
            </article>
          </section>

          <section className="bottom-grid">
            <article className="panel list-panel" id="grocery-lists">
              <div className="panel-heading">
                <div>
                  <h2>My grocery lists</h2>
                  <p>Keep track of what you need to buy</p>
                </div>
                <a href="/grocery-lists" className="text-link">
                  View all <span>→</span>
                </a>
              </div>

              {groceryLists.length === 0 ? (
                <p style={{ padding: 16 }}>
                  No grocery lists found. Create your first list to get started.
                </p>
              ) : (
                groceryLists.slice(0, 5).map((list) => (
                  <div className="grocery-list-card" key={list.id}>
                    <div className="list-symbol">🛒</div>
                    <div className="list-description">
                      <strong>{list.name}</strong>
                      <small>
                        {list._count?.items ?? 0} items · Updated{" "}
                        {formatDate(list.updatedAt)}
                      </small>
                    </div>
                    <span className="list-progress">
                      {list.status}
                    </span>
                  </div>
                ))
              )}
            </article>

            <article className="panel activity-panel" id="notifications">
              <div className="panel-heading">
                <div>
                  <h2>Recent notifications</h2>
                  <p>
                    {notificationData.unreadCount} unread notification(s)
                  </p>
                </div>
              </div>

              <div className="activity-list">
                {recentNotifications.length === 0 ? (
                  <p style={{ padding: 16 }}>
                    No notifications yet.
                  </p>
                ) : (
                  recentNotifications.map((notification) => (
                    <div className="activity-item" key={notification.id}>
                      <span className="activity-icon">
                        {notification.type === "EXPIRY" ? "⚠️" : "📦"}
                      </span>
                      <div>
                        <strong>{notification.title}</strong>
                        <small>{notification.message}</small>
                      </div>
                      <time>
                        {getRelativeDate(notification.createdAt)}
                      </time>
                    </div>
                  ))
                )}
              </div>
            </article>
          </section>

          <footer className="dashboard-footer">
            <span>© 2026 Smart Grocery Manager</span>
            <span>
              Making household management simpler <b>✳</b>
            </span>
          </footer>
        </div>
      </section>
    </main>
  );
}

