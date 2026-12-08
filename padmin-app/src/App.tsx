import { UnemploymentUsers, UnemploymentActivity, UnemploymentWorkbench } from "./Unemployment";
import {
  BarChartOutlined,
  AppstoreOutlined,
  CloseOutlined,
  CompassOutlined,
  DashboardOutlined,
  EditOutlined,
  ExperimentOutlined,
  FileTextOutlined,
  KeyOutlined,
  LoginOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  ReadOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  TrophyOutlined,
} from "@ant-design/icons";
import {
  Alert,
  Avatar,
  Breadcrumb,
  Button,
  Card,
  DatePicker,
  Drawer,
  Form,
  Grid,
  Input,
  InputNumber,
  Layout,
  Menu,
  Modal,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";

const TOKEN_KEY = "xuexidazi-auth-token";
const LEGACY_TOKEN_KEYS = ["exam-auth-token"];
const PAGE_SIZE = 20;

interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
  role: string;
  isAuthorized: boolean;
  createdAt: string;
  subscriptionExpiresOn: string | null;
}

interface UserRow extends AuthUser {
  lastActiveAt: string | null;
  lastActiveIp: string | null;
}

interface LoginLog {
  id: string;
  userId: string;
  username: string;
  ip: string;
  location: string;
  loginAt: string;
}

interface DailyUser {
  userId: string;
  email: string;
  displayName: string | null;
  registeredAt: string;
  firstSeenAt: string;
  lastSeenAt: string;
  pingCount: number;
  lastIp: string;
  lastLocation: string;
  flags: Record<string, number | boolean> | null;
}

interface HomepageVisitor {
  visitorKey: string;
  userId: string | null;
  email: string | null;
  displayName: string | null;
  isRegistered: boolean;
  ip: string;
  firstSeenAt: string;
  lastSeenAt: string;
  visitCount: number;
}

interface ProjectSummary {
  projectId: string;
  label: string;
  uniqueVisitors: number;
  totalClicks: number;
  breakdown?: Record<string, { label: string; uniqueVisitors: number; totalClicks: number }>;
}

interface PtoeCode {
  id: string;
  codePrefix: string;
  maxDevices: number;
  status: "active" | "disabled";
  expiresAt: string | null;
  buyerNote: string | null;
  createdAt: string;
  activeSessions: number;
}

interface PtoeSession {
  id: string;
  licenseCodeId: string;
  codePrefix: string;
  buyerNote: string | null;
  deviceId: string;
  deviceLabel: string | null;
  lastIp: string;
  expiresAt: string;
  lastSeenAt: string;
  createdAt: string;
  active: boolean;
}

interface PtoeLog {
  id: string;
  eventType: string;
  ip: string;
  userAgent: string | null;
  meta: Record<string, unknown> | null;
  createdAt: string;
  codePrefix: string | null;
  buyerNote: string | null;
}

function token() {
  try {
    return localStorage.getItem(TOKEN_KEY) || LEGACY_TOKEN_KEYS.map((key) => localStorage.getItem(key)).find(Boolean) || null;
  } catch {
    return null;
  }
}

function setToken(value: string | null) {
  try {
    if (value) {
      localStorage.setItem(TOKEN_KEY, value);
      LEGACY_TOKEN_KEYS.forEach((key) => localStorage.removeItem(key));
    } else {
      localStorage.removeItem(TOKEN_KEY);
      LEGACY_TOKEN_KEYS.forEach((key) => localStorage.removeItem(key));
    }
  } catch {
    /* ignore */
  }
}

async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const t = token();
  if (t) headers.set("Authorization", `Bearer ${t}`);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const res = await fetch(`/padmin/api${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "请求失败");
  return data as T;
}

function formatTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("zh-CN", { hour12: false });
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("zh-CN");
}

function moduleCounts(flags: DailyUser["flags"]) {
  if (!flags) return "—";
  const pick = (key: string) => {
    const value = flags[key];
    if (typeof value === "number") return value;
    return value === true ? 1 : 0;
  };
  const parts = [
    ["理论", pick("theory")],
    ["实操", pick("operate")],
    ["模考", pick("mock")],
  ].filter(([, count]) => Number(count) > 0);
  return parts.length ? parts.map(([label, count]) => `${label}${count}`).join("、") : "—";
}

function PageHead({ title, desc, extra }: { title: string; desc?: string; extra?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {desc ? <p>{desc}</p> : null}
      </div>
      {extra}
    </div>
  );
}

function LoginPage({ onLogin }: { onLogin: (user: AuthUser) => void }) {
  const [loading, setLoading] = useState(false);

  async function submit(values: { email: string; password: string }) {
    setLoading(true);
    try {
      const data = await api<{ token: string; user: AuthUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setToken(data.token);
      onLogin(data.user);
      message.success("已登录");
    } catch (error) {
      message.error(error instanceof Error ? error.message : "登录失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-screen">
      <Card className="login-card">
        <Typography.Title level={3}>StudyMate Admin</Typography.Title>
        <Typography.Paragraph type="secondary">使用统一管理员账号登录。</Typography.Paragraph>
        <Form layout="vertical" onFinish={submit}>
          <Form.Item name="email" label="邮箱" rules={[{ required: true, type: "email" }]}>
            <Input autoComplete="email" placeholder="admin@local.test" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true }]}>
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading}>
            登录
          </Button>
        </Form>
      </Card>
    </div>
  );
}

const menuGroups = [
  { key: "studymate", label: "StudyMate 公共体系", icon: <TeamOutlined />, children: [
    { key: "/users", icon: <TeamOutlined />, label: "用户管理" },
    { key: "/login-logs", icon: <LoginOutlined />, label: "登录日志" },
    { key: "/homepage", icon: <DashboardOutlined />, label: "主页访问" },
  ] },
  { key: "exam", label: "ExamMaster 工具", icon: <AppstoreOutlined />, children: [
    { key: "/exam/daily-activity", icon: <BarChartOutlined />, label: "备考活跃" },
  ] },
  { key: "ptoe", label: "PeriodicTable 工具", icon: <ExperimentOutlined />, children: [
    { key: "/ptoe/codes", icon: <KeyOutlined />, label: "授权码" },
    { key: "/ptoe/sessions", icon: <ThunderboltOutlined />, label: "在线设备" },
    { key: "/ptoe/logs", icon: <FileTextOutlined />, label: "激活日志" },
  ] },
  { key: "unemployment", label: "失业有数", icon: <CompassOutlined />, children: [
    { key: "/unemployment/users", icon: <TeamOutlined />, label: "用户管理" },
    { key: "/unemployment/activity", icon: <BarChartOutlined />, label: "访问活跃" },
    ...[["contents","资讯与指南"],["sources","资料来源"],["benefits","失业金政策"],["insurance","社保医保政策"],["training","培训补贴"],["home","首页板块"],["settings","工具管理"],["feedback","用户反馈"],["audit","操作记录"]].map(([key,label]) => ({ key: "/unemployment/" + key, icon: <FileTextOutlined />, label })),
  ] },
  { key: "gotit", label: "课本单词通 工具", icon: <ReadOutlined />, children: [
    { key: "/gotit/users", icon: <TeamOutlined />, label: "用户管理" },
    { key: "/gotit/classmates", icon: <TeamOutlined />, label: "同学关系" },
    { key: "/gotit/daily-activity", icon: <BarChartOutlined />, label: "学习活跃" },
    { key: "/gotit/leaderboard-stats", icon: <TrophyOutlined />, label: "排行榜数据" },
    { key: "/gotit/usage-stats", icon: <DashboardOutlined />, label: "使用统计" },
    { key: "/gotit/feedbacks", icon: <FileTextOutlined />, label: "意见反馈" },
  ] },
];
const MENU_OPEN_KEY = "padmin-menu-open-groups";
const SIDEBAR_COLLAPSED_KEY = "padmin-sidebar-collapsed";

function AdminShell({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const location = useLocation();
  const isMobile = Grid.useBreakpoint().lg === false;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigationRef = useRef<HTMLElement>(null);
  const selected = location.pathname;
  const activeGroup = menuGroups.find((group) => group.children.some((item) => item.key === selected));
  const activeItem = activeGroup?.children.find((item) => item.key === selected);
  const [openKeys, setOpenKeys] = useState<string[]>(() => {
    let saved: string[] = [];
    try {
      const value: unknown = JSON.parse(localStorage.getItem(MENU_OPEN_KEY) || "[]");
      if (Array.isArray(value)) saved = value.filter((key) => menuGroups.some((group) => group.key === key));
    } catch { /* use the current project */ }
    return [...new Set([...saved, ...(activeGroup ? [activeGroup.key] : [])])];
  });
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true"; }
    catch { return false; }
  });

  useEffect(() => {
    if (activeGroup) setOpenKeys((keys) => keys.includes(activeGroup.key) ? keys : [...keys, activeGroup.key]);
    setDrawerOpen(false);
  }, [selected, activeGroup]);

  useEffect(() => {
    try {
      localStorage.setItem(MENU_OPEN_KEY, JSON.stringify(openKeys));
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
    } catch { /* navigation still works without storage */ }
  }, [openKeys, collapsed]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const nav = navigationRef.current;
      const item = nav?.querySelector(".ant-menu-item-selected");
      if (!nav || !item) return;
      const bounds = nav.getBoundingClientRect();
      const selectedBounds = item.getBoundingClientRect();
      if (selectedBounds.top < bounds.top + 8) nav.scrollTop += selectedBounds.top - bounds.top - 8;
      else if (selectedBounds.bottom > bounds.bottom - 8) nav.scrollTop += selectedBounds.bottom - bounds.bottom + 8;
    });
    return () => cancelAnimationFrame(frame);
  }, [selected, isMobile, drawerOpen, collapsed]);

  const menuItems = [
    { key: "/", icon: <DashboardOutlined />, label: <Link to="/">总览</Link> },
    ...menuGroups.map((group) => ({ ...group, children: group.children.map((item) => ({
      ...item, label: <Link to={item.key} aria-current={selected === item.key ? "page" : undefined}>{item.label}</Link>,
    })) })),
  ];
  const navigation = (
    <>
      <div className="padmin-logo">
        <span className="padmin-mark" />
        <span>StudyMate</span>
        {isMobile && <Button className="padmin-drawer-close" type="text" icon={<CloseOutlined />} aria-label="关闭导航" onClick={() => setDrawerOpen(false)} />}
      </div>
      <nav ref={navigationRef} className="padmin-navigation" aria-label="后台导航">
        <Menu theme="dark" mode="inline" inlineCollapsed={false} inlineIndent={16} selectedKeys={[selected]} openKeys={openKeys} onOpenChange={setOpenKeys} onClick={() => setDrawerOpen(false)} items={menuItems} />
      </nav>
      <div className="padmin-nav-footer">
        <Button type="text" block icon={<MenuFoldOutlined />} onClick={() => setOpenKeys(activeGroup ? [activeGroup.key] : [])}>
          {activeGroup ? "收起其他项目" : "收起全部项目"}
        </Button>
      </div>
    </>
  );

  return (
    <Layout className="padmin-layout">
      {isMobile ? (
        <Drawer rootClassName="padmin-nav-drawer" placement="left" width={280} open={drawerOpen} onClose={() => setDrawerOpen(false)} closable={false} styles={{ body: { padding: 0 } }}>
          {navigation}
        </Drawer>
      ) : (
        <Layout.Sider className="padmin-sider" width={248} collapsedWidth={0} trigger={null} collapsed={collapsed}>
          {navigation}
        </Layout.Sider>
      )}
      <Layout className="padmin-main">
        <Layout.Header className="padmin-header">
          <div className="padmin-location">
            <Tooltip title={isMobile ? "打开导航" : collapsed ? "展开侧栏" : "收起侧栏"}>
              <Button type="text" icon={isMobile || collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />} aria-label={isMobile ? "打开导航" : collapsed ? "展开侧栏" : "收起侧栏"} aria-expanded={isMobile ? drawerOpen : !collapsed} onClick={() => isMobile ? setDrawerOpen(true) : setCollapsed(!collapsed)} />
            </Tooltip>
            <Breadcrumb items={[
              { title: selected === "/" ? "总览" : <Link to="/">总览</Link> },
              ...(activeGroup ? [{ title: activeGroup.label }, { title: activeItem?.label }] : []),
            ]} />
          </div>
          <Space className="padmin-account">
            <Typography.Text type="secondary" className="padmin-account-name">{user.displayName || user.email}</Typography.Text>
            <Button type="text" aria-label="退出登录"
              icon={<LogoutOutlined />}
              onClick={() => {
                setToken(null);
                onLogout();
              }}
            >
              <span className="padmin-logout-label">退出</span>
            </Button>
          </Space>
        </Layout.Header>
        <Layout.Content className="padmin-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/users" element={<StudyMateUsers />} />
            <Route path="/login-logs" element={<LoginLogs />} />
            <Route path="/homepage" element={<HomepageActivity />} />
            <Route path="/exam/daily-activity" element={<DailyActivity />} />
            <Route path="/exam/users" element={<Navigate to="/users" replace />} />
            <Route path="/exam/login-logs" element={<Navigate to="/login-logs" replace />} />
            <Route path="/exam/homepage" element={<Navigate to="/homepage" replace />} />
            <Route path="/ptoe/codes" element={<PtoeCodes />} />
            <Route path="/ptoe/sessions" element={<PtoeSessions />} />
            <Route path="/ptoe/logs" element={<PtoeLogs />} />
            <Route path="/unemployment/users" element={<UnemploymentUsers api={api} />} />
            <Route path="/unemployment/activity" element={<UnemploymentActivity api={api} />} />
            {["contents","sources","benefits","insurance","training","home","settings","feedback","audit"].map(section => <Route key={section} path={"/unemployment/"+section} element={<UnemploymentWorkbench section={section} />} />)}
            <Route path="/gotit/users" element={<GotItUsers />} />
            <Route path="/gotit/classmates" element={<GotItClassmates />} />
            <Route path="/gotit/daily-activity" element={<GotItDailyActivity />} />
            <Route path="/gotit/leaderboard-stats" element={<GotItLeaderboardStats />} />
            <Route path="/gotit/usage-stats" element={<GotItUsageStats />} />
            <Route path="/gotit/feedbacks" element={<GotItFeedbacks />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout.Content>
      </Layout>
    </Layout>
  );
}

function Dashboard() {
  const [data, setData] = useState({
    users: 0,
    todayActive: 0,
    licenseCodes: 0,
    activePtoeSessions: 0,
    gotitUsers: 0,
    gotitTodayActive: 0,
    gotitTodayRegistered: 0,
  });
  const [error, setError] = useState("");
  useEffect(() => {
    api<typeof data>("/summary").then(setData).catch((e) => setError(e.message));
  }, []);
  return (
    <>
      <PageHead title="后台总览" desc="统一管理 StudyMate 公共用户体系及 ExamMaster、PeriodicTable、课本单词通工具数据。" />
      {error ? <Alert type="warning" message={error} showIcon style={{ marginBottom: 16 }} /> : null}
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16 }}>
          <Card><Statistic title="StudyMate 用户" value={data.users} /></Card>
          <Card><Statistic title="StudyMate 今日活跃" value={data.todayActive} /></Card>
          <Card><Statistic title="周期表授权码" value={data.licenseCodes} /></Card>
          <Card><Statistic title="周期表有效会话" value={data.activePtoeSessions} /></Card>
          <Card><Statistic title="课本单词通用户" value={data.gotitUsers} /></Card>
          <Card><Statistic title="课本单词通今日活跃" value={data.gotitTodayActive} /></Card>
          <Card><Statistic title="课本单词通今日注册" value={data.gotitTodayRegistered} /></Card>
        </div>
        <Alert
          type="info"
          showIcon
          message="数据源"
          description="本后台由 XueXiDaZi server 直接连接学习搭子公共用户库与各工具数据库，不调用旧项目管理 API。"
        />
      </Space>
    </>
  );
}

function StudyMateUsers() {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({ todayActiveCount: 0, todayRegisteredCount: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (query) params.set("q", query);
      const data = await api<{
        users: UserRow[];
        total: number;
        todayActiveCount: number;
        todayRegisteredCount: number;
      }>(`/studymate/users?${params}`);
      setRows(data.users);
      setTotal(data.total);
      setStats({ todayActiveCount: data.todayActiveCount, todayRegisteredCount: data.todayRegisteredCount });
    } catch (e) {
      message.error(e instanceof Error ? e.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [page, query]);

  useEffect(() => void load(), [load]);

  async function patchUser(id: string, body: Record<string, unknown>) {
    const data = await api<{ user: UserRow }>(`/studymate/users/${id}`, { method: "PATCH", body: JSON.stringify(body) });
    setRows((prev) => prev.map((row) => (row.id === id ? data.user : row)));
  }

  const columns: ColumnsType<UserRow> = [
    { title: "邮箱", dataIndex: "email", width: 260 },
    { title: "用户名", dataIndex: "displayName", render: (v, r) => v || (r.role === "admin" ? "管理员" : "—") },
    { title: "角色", dataIndex: "role", render: (v) => <Tag color={v === "admin" ? "blue" : "default"}>{v}</Tag> },
    { title: "注册日期", dataIndex: "createdAt", render: formatDate },
    { title: "最后访问", dataIndex: "lastActiveAt", render: formatTime },
    {
      title: "授权",
      dataIndex: "isAuthorized",
      render: (v, r) => (
        <Switch
          disabled={r.role === "admin"}
          checked={v}
          onChange={(checked) => patchUser(r.id, { isAuthorized: checked }).catch((e) => message.error(e.message))}
        />
      ),
    },
    {
      title: "订阅到期日",
      dataIndex: "subscriptionExpiresOn",
      render: (v, r) => (
        <Input
          type="date"
          disabled={r.role === "admin"}
          defaultValue={v || ""}
          onBlur={(e) => patchUser(r.id, { subscriptionExpiresOn: e.target.value || null }).catch((err) => message.error(err.message))}
        />
      ),
    },
  ];

  return (
    <>
      <PageHead
        title="用户管理"
        desc={`StudyMate 统一账号。今日活跃 ${stats.todayActiveCount} 人，今日注册 ${stats.todayRegisteredCount} 人。`}
        extra={
          <Input.Search
            allowClear
            placeholder="搜索邮箱、用户名"
            onSearch={(value) => {
              setPage(1);
              setQuery(value.trim());
            }}
            style={{ width: 280 }}
          />
        }
      />
      <Table rowKey="id" loading={loading} columns={columns} dataSource={rows} pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: setPage }} scroll={{ x: 980 }} />
    </>
  );
}

function LoginLogs() {
  const [rows, setRows] = useState<LoginLog[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setLoading(true);
    api<{ logs: LoginLog[] }>("/studymate/login-logs").then((d) => setRows(d.logs)).catch((e) => message.error(e.message)).finally(() => setLoading(false));
  }, []);
  return (
    <>
      <PageHead title="登录日志" desc="StudyMate 统一账号登录记录。" />
      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        columns={[
          { title: "用户名", dataIndex: "username" },
          { title: "登录时间", dataIndex: "loginAt", render: formatTime },
          { title: "地点", dataIndex: "location" },
          { title: "IP", dataIndex: "ip", className: "mono" },
        ]}
        pagination={{ pageSize: PAGE_SIZE }}
      />
    </>
  );
}

function DailyActivity() {
  const [date, setDate] = useState(dayjs());
  const [rows, setRows] = useState<DailyUser[]>([]);
  const [loading, setLoading] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    api<{ users: DailyUser[] }>(`/exam/daily-activity?date=${date.format("YYYY-MM-DD")}`)
      .then((d) => setRows(d.users))
      .catch((e) => message.error(e.message))
      .finally(() => setLoading(false));
  }, [date]);
  useEffect(() => void load(), [load]);
  return (
    <>
      <PageHead title="备考活跃" desc="ExamMaster 备考工具登录态访问和模块进入记录。" extra={<Space><DatePicker value={date} onChange={(v) => v && setDate(v)} /><Button onClick={load}>查询</Button></Space>} />
      <Table
        rowKey="userId"
        loading={loading}
        dataSource={rows}
        columns={[
          { title: "邮箱", dataIndex: "email" },
          { title: "用户名", dataIndex: "displayName", render: (v) => v || "—" },
          { title: "首次活跃", dataIndex: "firstSeenAt", render: formatTime },
          { title: "末次活跃", dataIndex: "lastSeenAt", render: formatTime },
          { title: "次数", dataIndex: "pingCount" },
          { title: "IP", dataIndex: "lastIp", className: "mono" },
          { title: "模块", dataIndex: "flags", render: moduleCounts },
        ]}
        pagination={{ pageSize: PAGE_SIZE }}
        scroll={{ x: 900 }}
      />
    </>
  );
}

function HomepageActivity() {
  const [date, setDate] = useState(dayjs());
  const [visitors, setVisitors] = useState<HomepageVisitor[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    api<{ visitors: HomepageVisitor[]; projects: ProjectSummary[] }>(`/studymate/homepage-activity?date=${date.format("YYYY-MM-DD")}`)
      .then((d) => {
        setVisitors(d.visitors);
        setProjects(d.projects);
      })
      .catch((e) => message.error(e.message))
      .finally(() => setLoading(false));
  }, [date]);
  useEffect(() => void load(), [load]);
  return (
    <>
      <PageHead title="主页访问" desc="StudyMate 根站访问和工具入口点击。" extra={<Space><DatePicker value={date} onChange={(v) => v && setDate(v)} /><Button onClick={load}>查询</Button></Space>} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginBottom: 16 }}>
        {projects.map((p) => (
          <Card key={p.projectId} loading={loading}>
            <Statistic title={p.label} value={p.totalClicks} suffix="次点击" />
            <Typography.Text type="secondary">{p.uniqueVisitors} 位访客</Typography.Text>
          </Card>
        ))}
      </div>
      <Table
        rowKey="visitorKey"
        loading={loading}
        dataSource={visitors}
        columns={[
          { title: "访客", render: (_, r) => r.email || "匿名访客" },
          { title: "类型", render: (_, r) => <Tag color={r.isRegistered ? "blue" : "default"}>{r.isRegistered ? "已登录" : "匿名"}</Tag> },
          { title: "首次访问", dataIndex: "firstSeenAt", render: formatTime },
          { title: "末次访问", dataIndex: "lastSeenAt", render: formatTime },
          { title: "次数", dataIndex: "visitCount" },
          { title: "IP", dataIndex: "ip", className: "mono" },
        ]}
        pagination={{ pageSize: PAGE_SIZE }}
      />
    </>
  );
}

function PtoeCodes() {
  const [rows, setRows] = useState<PtoeCode[]>([]);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const load = useCallback(() => {
    setLoading(true);
    api<{ codes: PtoeCode[] }>("/ptoe/codes").then((d) => setRows(d.codes)).catch((e) => message.error(e.message)).finally(() => setLoading(false));
  }, []);
  useEffect(() => void load(), [load]);
  async function createCode(values: { buyerNote?: string; maxDevices?: number; expiresAt?: dayjs.Dayjs }) {
    const data = await api<{ code: string }>("/ptoe/codes", {
      method: "POST",
      body: JSON.stringify({
        buyerNote: values.buyerNote,
        maxDevices: values.maxDevices,
        expiresAt: values.expiresAt?.toISOString(),
      }),
    });
    Modal.success({ title: "新授权码（仅显示一次）", content: <Typography.Text copyable className="mono">{data.code}</Typography.Text> });
    form.resetFields();
    load();
  }
  async function patchCode(id: string, body: Record<string, unknown>) {
    await api(`/ptoe/codes/${id}`, { method: "PATCH", body: JSON.stringify(body) });
    load();
  }
  return (
    <>
      <PageHead title="周期表授权码" desc="生成、停用和管理 PeriodicTable 授权码。" />
      <Card style={{ marginBottom: 16 }}>
        <Form form={form} layout="inline" onFinish={createCode}>
          <Form.Item name="buyerNote" label="备注"><Input placeholder="例如：微信-张三" /></Form.Item>
          <Form.Item name="maxDevices" label="设备数" initialValue={2}><InputNumber min={1} max={10} /></Form.Item>
          <Form.Item name="expiresAt" label="过期时间"><DatePicker showTime /></Form.Item>
          <Button type="primary" htmlType="submit">生成授权码</Button>
        </Form>
      </Card>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        columns={[
          { title: "前缀", dataIndex: "codePrefix", className: "mono" },
          { title: "状态", dataIndex: "status", render: (v) => <Tag color={v === "active" ? "green" : "red"}>{v === "active" ? "启用" : "停用"}</Tag> },
          { title: "设备", render: (_, r) => `${r.activeSessions}/${r.maxDevices}` },
          { title: "备注", dataIndex: "buyerNote", render: (v) => v || "—" },
          { title: "过期", dataIndex: "expiresAt", render: formatTime },
          { title: "创建", dataIndex: "createdAt", render: formatTime },
          {
            title: "操作",
            render: (_, r) => (
              <Space>
                <Button size="small" onClick={() => patchCode(r.id, { status: r.status === "active" ? "disabled" : "active" })}>{r.status === "active" ? "停用" : "启用"}</Button>
                <Button size="small" danger onClick={() => api(`/ptoe/codes/${r.id}/revoke-all`, { method: "POST" }).then(load).catch((e) => message.error(e.message))}>撤销会话</Button>
              </Space>
            ),
          },
        ]}
        pagination={{ pageSize: PAGE_SIZE }}
        scroll={{ x: 980 }}
      />
    </>
  );
}

function PtoeSessions() {
  const [rows, setRows] = useState<PtoeSession[]>([]);
  const [loading, setLoading] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    api<{ sessions: PtoeSession[] }>("/ptoe/sessions").then((d) => setRows(d.sessions)).catch((e) => message.error(e.message)).finally(() => setLoading(false));
  }, []);
  useEffect(() => void load(), [load]);
  return (
    <>
      <PageHead title="周期表在线设备" desc="查看设备绑定，必要时强制解绑。" extra={<Button onClick={load}>刷新</Button>} />
      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        columns={[
          { title: "状态", dataIndex: "active", render: (v) => <Tag color={v ? "green" : "default"}>{v ? "在线" : "失效"}</Tag> },
          { title: "授权码", dataIndex: "codePrefix", className: "mono" },
          { title: "备注", dataIndex: "buyerNote", render: (v) => v || "—" },
          { title: "设备", dataIndex: "deviceId", className: "mono", ellipsis: true },
          { title: "最近 IP", dataIndex: "lastIp", className: "mono" },
          { title: "最后访问", dataIndex: "lastSeenAt", render: formatTime },
          { title: "过期", dataIndex: "expiresAt", render: formatTime },
          { title: "操作", render: (_, r) => <Button danger size="small" onClick={() => api(`/ptoe/sessions/${r.id}`, { method: "DELETE" }).then(load).catch((e) => message.error(e.message))}>强制解绑</Button> },
        ]}
        pagination={{ pageSize: PAGE_SIZE }}
        scroll={{ x: 1000 }}
      />
    </>
  );
}

function PtoeLogs() {
  const [rows, setRows] = useState<PtoeLog[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setLoading(true);
    api<{ logs: PtoeLog[] }>("/ptoe/logs?limit=100").then((d) => setRows(d.logs)).catch((e) => message.error(e.message)).finally(() => setLoading(false));
  }, []);
  return (
    <>
      <PageHead title="周期表激活日志" desc="授权码激活、失败和解绑事件。" />
      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        columns={[
          { title: "时间", dataIndex: "createdAt", render: formatTime },
          { title: "事件", dataIndex: "eventType" },
          { title: "授权码", dataIndex: "codePrefix", className: "mono", render: (v) => v || "—" },
          { title: "备注", dataIndex: "buyerNote", render: (v) => v || "—" },
          { title: "IP", dataIndex: "ip", className: "mono" },
          { title: "详情", dataIndex: "meta", render: (v) => (v ? JSON.stringify(v) : "—") },
        ]}
        pagination={{ pageSize: PAGE_SIZE }}
        scroll={{ x: 900 }}
      />
    </>
  );
}

interface GotItUserRow {
  id: string;
  openidMasked: string;
  nickname: string;
  avatarUrl: string;
  phoneBound: boolean;
  lastActiveIp: string | null;
  lastActiveLocation: string | null;
  masteredCount: number;
  weakCount: number;
  selectedUnitId: string;
  currentTextbook: { publisherName: string; bookName: string } | null;
  courseSetupCompleted: boolean;
  currentThemeName: string;
  progressUpdatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface GotItDailyUser {
  userId: string;
  nickname: string;
  wordsStudied: number;
  studyMinutes: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

interface GotItFeedbackRow {
  id: string;
  category: string;
  content: string;
  nickname: string;
  createdAt: string;
  updatedAt: string | null;
  replyCount: number;
  lastSender: "user" | "admin" | null;
  lastContent: string | null;
  needsReply: boolean;
  userUnread: boolean;
}

interface GotItFeedbackReply {
  id: string;
  sender: "user" | "admin";
  content: string;
  createdAt: string | null;
}

interface GotItFeedbackDetail {
  id: string;
  category: string;
  content: string;
  nickname: string;
  createdAt: string;
  updatedAt: string | null;
  replies: GotItFeedbackReply[];
}

const gotitFeedbackCategoryLabels: Record<string, string> = {
  bug: "错误反馈",
  malfunction: "功能异常",
  experience: "体验问题",
  feature: "新功能建议",
  other: "其他",
};

function GotItUsers() {
  const [rows, setRows] = useState<GotItUserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({ totalUsers: 0, todayActiveCount: 0, todayRegisteredCount: 0, reminderEnabledCount: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (query) params.set("q", query);
      const data = await api<{
        users: GotItUserRow[];
        total: number;
        totalUsers: number;
        todayActiveCount: number;
        todayRegisteredCount: number;
        reminderEnabledCount: number;
      }>(`/gotit/users?${params}`);
      setRows(data.users);
      setTotal(data.total);
      setStats({
        totalUsers: data.totalUsers,
        todayActiveCount: data.todayActiveCount,
        todayRegisteredCount: data.todayRegisteredCount,
        reminderEnabledCount: data.reminderEnabledCount,
      });
    } catch (error) {
      message.error(error instanceof Error ? error.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [page, query]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <PageHead
        title="课本单词通用户"
        desc={`总用户数 ${stats.totalUsers} 人，今日注册 ${stats.todayRegisteredCount} 人，今日活跃 ${stats.todayActiveCount} 人，已开启学习提醒 ${stats.reminderEnabledCount} 人。`}
        extra={<Space><Input.Search allowClear placeholder="搜索昵称/openid" onSearch={(v) => { setPage(1); setQuery(v); }} /><Button onClick={() => void load()}>刷新</Button></Space>}
      />
      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        columns={[
          {
            title: "头像",
            width: 72,
            render: (_, r) => (
              <Avatar src={r.avatarUrl || undefined} size={40}>
                {r.nickname.slice(0, 1) || "?"}
              </Avatar>
            ),
          },
          { title: "昵称", dataIndex: "nickname" },
          { title: "掌握", dataIndex: "masteredCount", width: 72 },
          { title: "生词", dataIndex: "weakCount", width: 72 },
          {
            title: "当前教材",
            width: 240,
            render: (_, r) => r.currentTextbook
              ? `${r.currentTextbook.publisherName} · ${r.currentTextbook.bookName}`
              : r.selectedUnitId ? "无法识别" : "未选择",
          },
          {
            title: "当前单元",
            dataIndex: "selectedUnitId",
            ellipsis: true,
            render: (v: string) => v || "—",
          },
          { title: "当前主题", dataIndex: "currentThemeName", width: 110 },
          {
            title: "进度同步",
            dataIndex: "progressUpdatedAt",
            width: 168,
            render: (v: string | null) => formatTime(v),
          },
          { title: "IP", dataIndex: "lastActiveIp", width: 140, className: "mono", render: (v: string | null) => v || "—" },
          { title: "区域", dataIndex: "lastActiveLocation", width: 160, render: (v: string | null) => v || "—" },
          { title: "OpenID", dataIndex: "openidMasked", className: "mono" },
          { title: "手机号", render: (_, r) => (r.phoneBound ? "已绑定" : "—") },
          { title: "注册时间", dataIndex: "createdAt", render: formatTime },
          { title: "更新时间", dataIndex: "updatedAt", render: formatTime },
        ]}
        pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: setPage, showTotal: (value) => `共 ${value} 条` }}
        scroll={{ x: 1280 }}
      />
    </>
  );
}

interface GotItClassmateIdentity {
  id: string;
  nickname: string | null;
}

interface GotItClassmateUser extends GotItClassmateIdentity {
  relationCount: number;
  activeCount: number;
  updatedAt: string;
}

interface GotItClassmateRelation {
  id: string;
  userA: GotItClassmateIdentity;
  userB: GotItClassmateIdentity;
  status: string;
  source: string;
  createdAt: string;
  updatedAt: string;
}

type GotItClassmatesPage =
  | { view: "users"; rows: GotItClassmateUser[]; total: number }
  | { view: "relations"; rows: GotItClassmateRelation[]; total: number };

const classmateSourceLabels: Record<string, string> = {
  CLASSMATE_INVITE: "同学邀请",
  UNIT_INVITE: "单元邀请",
  DICTATION_RESULT: "听写成绩分享",
  WORD_MATCH_CHALLENGE: "消消乐挑战",
};

function classmateIdentity(user: GotItClassmateIdentity) {
  return (
    <Space direction="vertical" size={0}>
      <Typography.Text strong>{user.nickname || "未设置昵称"}</Typography.Text>
      <Typography.Text className="mono" type="secondary" copyable>{user.id}</Typography.Text>
    </Space>
  );
}

function GotItClassmates() {
  const [view, setView] = useState<"users" | "relations">("users");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<GotItClassmatesPage>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setData(undefined);
    const params = new URLSearchParams({ view, page: String(page) });
    if (query) params.set("q", query);
    if (view === "relations" && status) params.set("status", status);
    api<GotItClassmatesPage>(`/gotit/classmates?${params}`, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setData(result); })
      .catch((e: Error) => { if (!controller.signal.aborted) setError(e.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [view, page, query, status, refresh]);

  function search(value: string) {
    setQuery(value.trim());
    setPage(1);
  }

  const pagination = {
    current: page, pageSize: PAGE_SIZE, total: data?.view === view ? data.total : 0, onChange: setPage, showSizeChanger: false,
    showTotal: (total: number) => view === "users" ? `共 ${total} 位用户` : `共 ${total} 条关系`,
  };

  return (
    <>
      <PageHead title="同学关系" desc="查看曾关联过同学的用户，以及仍在关联和已解除的关系。" />
      <Tabs
        activeKey={view}
        items={[{ key: "users", label: "关联用户" }, { key: "relations", label: "关联关系" }]}
        onChange={(key) => { setView(key === "relations" ? "relations" : "users"); setStatus(""); setPage(1); }}
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search
          aria-label="搜索昵称或用户 ID" placeholder="搜索昵称或用户 ID" allowClear maxLength={100}
          value={draft} onChange={(event) => setDraft(event.target.value)} onSearch={search}
          style={{ width: 245 }}
        />
        {view === "relations" && (
          <Select
            aria-label="关系状态" value={status} style={{ width: 120 }}
            options={[{ value: "", label: "全部状态" }, { value: "ACTIVE", label: "已关联" }, { value: "REMOVED", label: "已解除" }]}
            onChange={(value) => { setStatus(value); setPage(1); }}
          />
        )}
        <Button onClick={() => setRefresh((value) => value + 1)}>刷新</Button>
      </Space>
      {error ? <Alert type="error" showIcon message="加载同学关系失败" description={error} /> : view === "users" ? (
        <Table<GotItClassmateUser>
          rowKey="id" loading={loading} dataSource={data?.view === "users" ? data.rows : []}
          pagination={pagination} scroll={{ x: 815 }}
          locale={{ emptyText: loading ? "加载中" : "没有符合条件的关联用户" }}
          columns={[
            { title: "用户", width: 340, render: (_, user) => classmateIdentity(user) },
            { title: "当前同学数", dataIndex: "activeCount", width: 110 },
            { title: "曾关联同学数", dataIndex: "relationCount", width: 125 },
            { title: "最近关系更新", dataIndex: "updatedAt", width: 175, render: formatTime },
            { title: "操作", width: 100, render: (_, user) => (
              <Button type="link" style={{ paddingInline: 0 }} onClick={() => {
                setView("relations"); setStatus(""); setDraft(user.id); search(user.id);
              }}>查看关系</Button>
            ) },
          ]}
        />
      ) : (
        <Table<GotItClassmateRelation>
          rowKey="id" loading={loading} dataSource={data?.view === "relations" ? data.rows : []}
          pagination={pagination} scroll={{ x: 1190 }}
          locale={{ emptyText: loading ? "加载中" : "没有符合条件的关联关系" }}
          columns={[
            { title: "关联用户一", width: 325, render: (_, relation) => classmateIdentity(relation.userA) },
            { title: "关联用户二", width: 325, render: (_, relation) => classmateIdentity(relation.userB) },
            { title: "状态", dataIndex: "status", width: 90, render: (value: string) => (
              <Tag color={value === "ACTIVE" ? "green" : undefined}>
                {value === "ACTIVE" ? "已关联" : value === "REMOVED" ? "已解除" : value}
              </Tag>
            ) },
            { title: "来源", dataIndex: "source", width: 135, render: (value: string) => classmateSourceLabels[value] ?? value },
            { title: "首次关联", dataIndex: "createdAt", width: 165, render: formatTime },
            { title: "最近更新", dataIndex: "updatedAt", width: 165, render: formatTime },
          ]}
        />
      )}
    </>
  );
}

function GotItDailyActivity() {
  const [date, setDate] = useState(dayjs());
  const [rows, setRows] = useState<GotItDailyUser[]>([]);
  const [loading, setLoading] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    api<{ users: GotItDailyUser[] }>(`/gotit/daily-activity?date=${date.format("YYYY-MM-DD")}`)
      .then((d) => setRows(d.users))
      .catch((e) => message.error(e.message))
      .finally(() => setLoading(false));
  }, [date]);
  useEffect(() => void load(), [load]);
  return (
    <>
      <PageHead title="课本单词通学习活跃" desc="按日查看 user_daily_stats 学习数据。" extra={<Space><DatePicker value={date} onChange={(v) => v && setDate(v)} /><Button onClick={load}>查询</Button></Space>} />
      <Table
        rowKey="userId"
        loading={loading}
        dataSource={rows}
        columns={[
          { title: "昵称", dataIndex: "nickname" },
          { title: "今日单词", dataIndex: "wordsStudied" },
          { title: "今日时长(分钟)", dataIndex: "studyMinutes" },
          { title: "首次活跃", dataIndex: "firstSeenAt", render: formatTime },
          { title: "末次活跃", dataIndex: "lastSeenAt", render: formatTime },
        ]}
        pagination={{ pageSize: PAGE_SIZE }}
        scroll={{ x: 900 }}
      />
    </>
  );
}

interface GotItUsageEvent {
  id: string;
  eventName: string;
  properties: Record<string, string | number | boolean | null>;
  nickname: string;
  occurredAt: string;
}

interface GotItUsageStatsPayload {
  date: string;
  total: number;
  page: number;
  pageSize: number;
  analyticsEnabled: boolean;
  featureAnnouncementsEnabled: boolean;
  leaderboardDisplayLimit: number;
  counts: Record<string, number>;
  exportModes: Record<string, number>;
  themes: Array<{ themeId: string; themeName: string; users: number }>;
  textbookStats: {
    totalUsers: number;
    selectedUsers: number;
    unselectedUsers: number;
    unknownUsers: number;
    textbooks: Array<{ key: string; publisherName: string; bookName: string; users: number }>;
  };
  recentEvents: GotItUsageEvent[];
}

const gotItEventLabels: Record<string, string> = {
  theme_selected: "选择主题",
  feature_announcement_view: "新功能通知展示",
  feature_announcement_dismiss: "新功能通知关闭",
  feature_announcement_action: "新功能通知主按钮",
  home_export_click: "首页导出入口",
  home_word_match_click: "首页消消乐入口",
  home_grammar_click: "语法课堂",
  wordlist_export_click: "导出词表",
  weakbook_click: "进入生词本",
  dictation_start: "开始听写",
  unit_wordlist_click: "本单元词表",
  meaning_self_test_click: "释义自测",
  classmates_tab_view: "同学",
  classmate_invite_click: "邀请同学",
  leaderboard_view: "排行榜",
};

function usageEventDetails(event: GotItUsageEvent): string {
  const p = event.properties;
  const course = [p.publisherName, p.bookName, p.unitName].filter(Boolean).join(" · ");
  if (event.eventName === "home_grammar_click") return "首页入口";
  if (event.eventName === "classmate_invite_click") {
    const sourceLabels: Record<string, string> = {
      classmates_header: "同学页顶部",
      classmates_empty: "同学页空状态",
      leaderboard: "排行榜",
      dictation_reward: "听写完成页",
    };
    return [sourceLabels[String(p.source)] ?? p.source, course].filter(Boolean).join(" · ") || "—";
  }
  if (event.eventName === "classmates_tab_view") return p.source === "tabbar" ? "底部导航" : "—";
  if (event.eventName === "leaderboard_view") return p.source === "classmates_page" ? "同学页" : "—";
  if (event.eventName === "dictation_start") {
    const prompt = p.prompt === "english" ? "英文单词" : "中文释义";
    const mode = p.mode === "paper" ? "纸笔默写" : p.mode === "online" ? "在线输入" : "释义自测";
    const order = p.order === "shuffle" ? "乱序" : "顺序";
    return [course, prompt, mode, `${p.wordCount ?? 0}词`, `${p.intervalSeconds ?? 0}秒`, order, `${p.repeatCount ?? 1}遍`].filter(Boolean).join(" · ");
  }
  if (event.eventName === "wordlist_export_click") {
    const mode = p.mode === "chinese" ? "中文词表" : p.mode === "english" ? "英文词表" : "单词表";
    return [course, mode, `${p.wordCount ?? 0}词`, p.shuffled ? "乱序" : ""].filter(Boolean).join(" · ");
  }
  if (event.eventName === "theme_selected") return String(p.themeName ?? p.themeId ?? "—");
  return [course, p.source].filter(Boolean).join(" · ") || "—";
}

interface GotItActiveTextbooksPayload {
  period: "week" | "month" | "last_month";
  startDate: string;
  endDate: string;
  totalUsers: number;
  unselectedUsers: number;
  unknownUsers: number;
  versions: Array<{ publisherId: string; publisherName: string; users: number }>;
}

function GotItActiveTextbooks({ refreshKey }: { refreshKey: number }) {
  const [period, setPeriod] = useState<GotItActiveTextbooksPayload["period"]>("week");
  const [data, setData] = useState<GotItActiveTextbooksPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    api<GotItActiveTextbooksPayload>(`/gotit/active-textbooks?period=${period}`, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setData(result); })
      .catch((e: Error) => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [period, refreshKey]);

  const stats = data?.period === period ? data : null;
  return (
    <Card title="活跃用户教材版本榜" style={{ marginTop: 16 }} extra={
      <Select<GotItActiveTextbooksPayload["period"]>
        aria-label="活跃用户统计周期"
        value={period}
        onChange={setPeriod}
        options={[{ value: "week", label: "本周" }, { value: "month", label: "本月" }, { value: "last_month", label: "上月" }]}
        style={{ width: 96 }}
      />
    }>
      <Typography.Paragraph type="secondary">
        所选周期内累计学力 ≥ 5 分，且学习时长 ≥ 5 分钟。每人按最近同步的教材版本归类。
      </Typography.Paragraph>
      {error ? <Alert type="error" showIcon message="教材版本榜加载失败" description={error} /> : (
        <>
          {stats && (
            <>
              <Typography.Paragraph type="secondary">{stats.startDate} 至 {stats.endDate}（北京时间）</Typography.Paragraph>
              <Space size="large" wrap style={{ marginBottom: 16 }}>
                <Statistic title="活跃用户" value={stats.totalUsers} suffix="人" />
                <Statistic title="未选择教材" value={stats.unselectedUsers} suffix="人" />
                <Statistic title="教材无法识别" value={stats.unknownUsers} suffix="人" />
              </Space>
            </>
          )}
          <Table
            rowKey="publisherId"
            size="small"
            pagination={false}
            loading={!stats}
            dataSource={stats?.versions ?? []}
            columns={[
              { title: "排名", width: 68, render: (_, _row, index) => index + 1 },
              { title: "教材版本 / 词汇系列", dataIndex: "publisherName" },
              { title: "活跃人数", dataIndex: "users", width: 100 },
              {
                title: "占全部活跃用户",
                width: 145,
                render: (_, row) => `${((row.users / (stats?.totalUsers || 1)) * 100).toFixed(1)}%`,
              },
            ]}
            scroll={{ x: 500 }}
            locale={{ emptyText: "暂无可上榜的教材版本" }}
          />
        </>
      )}
    </Card>
  );
}

function GotItUsageStats() {
  const [date, setDate] = useState(dayjs());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [refreshKey, setRefreshKey] = useState(0);
  const [data, setData] = useState<GotItUsageStatsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [switchingAnnouncements, setSwitchingAnnouncements] = useState(false);
  const [savingLeaderboardLimit, setSavingLeaderboardLimit] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    api<GotItUsageStatsPayload>(`/gotit/usage-stats?date=${date.format("YYYY-MM-DD")}&page=${page}&pageSize=${pageSize}`, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setPage(result.page);
      })
      .catch((e) => { if (!controller.signal.aborted) message.error(e.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [date, page, pageSize, refreshKey]);

  async function toggleAnalytics(enabled: boolean) {
    setSwitching(true);
    try {
      await api<{ analyticsEnabled: boolean }>("/gotit/analytics-config", {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      });
      setData((previous) => previous ? { ...previous, analyticsEnabled: enabled } : previous);
      message.success(enabled ? "事件上传已开启" : "事件上传已关闭");
    } catch (error) {
      message.error(error instanceof Error ? error.message : "配置更新失败");
    } finally {
      setSwitching(false);
    }
  }

  async function toggleFeatureAnnouncements(enabled: boolean) {
    setSwitchingAnnouncements(true);
    try {
      await api<{ featureAnnouncementsEnabled: boolean }>("/gotit/feature-announcements-config", {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      });
      setData((previous) => previous ? { ...previous, featureAnnouncementsEnabled: enabled } : previous);
      message.success(enabled ? "新功能通知已开启" : "新功能通知已全局关闭");
    } catch (error) {
      message.error(error instanceof Error ? error.message : "配置更新失败");
    } finally {
      setSwitchingAnnouncements(false);
    }
  }

  async function updateLeaderboardLimit(displayLimit: number) {
    setSavingLeaderboardLimit(true);
    try {
      const result = await api<{ leaderboardDisplayLimit: number }>("/gotit/leaderboard-config", {
        method: "PATCH",
        body: JSON.stringify({ displayLimit }),
      });
      setData((previous) => previous ? { ...previous, leaderboardDisplayLimit: result.leaderboardDisplayLimit } : previous);
      message.success(`排行榜已设为 Top ${result.leaderboardDisplayLimit}`);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "配置更新失败");
    } finally {
      setSavingLeaderboardLimit(false);
    }
  }

  const counts = data?.counts ?? {};
  const exports = data?.exportModes ?? {};
  const metricCards = [
    ["首页导出入口", counts.home_export_click ?? 0],
    ["首页消消乐入口", counts.home_word_match_click ?? 0],
    ["语法课堂", counts.home_grammar_click ?? 0],
    ["实际导出", counts.wordlist_export_click ?? 0],
    ["进入生词本", counts.weakbook_click ?? 0],
    ["开始听写", counts.dictation_start ?? 0],
    ["本单元词表", counts.unit_wordlist_click ?? 0],
    ["释义自测", counts.meaning_self_test_click ?? 0],
    ["同学", counts.classmates_tab_view ?? 0],
    ["邀请同学", counts.classmate_invite_click ?? 0],
    ["排行榜", counts.leaderboard_view ?? 0],
    ["新功能通知展示", counts.feature_announcement_view ?? 0],
    ["新功能主按钮", counts.feature_announcement_action ?? 0],
  ] as const;

  return (
    <>
      <PageHead
        title="课本单词通使用统计"
        desc="管理事件上传、首页新功能通知与排行榜展示人数。"
        extra={<Space><DatePicker value={date} onChange={(v) => { if (v) { setDate(v); setPage(1); } }} /><Button onClick={() => setRefreshKey((value) => value + 1)}>查询</Button></Space>}
      />
      <Card style={{ marginBottom: 16 }}>
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <Space size="middle" wrap>
            <Typography.Text strong>排行榜展示人数</Typography.Text>
            <Select
              aria-label="排行榜展示人数"
              value={data?.leaderboardDisplayLimit ?? 10}
              options={[10, 20, 50, 100].map((value) => ({ value, label: `Top ${value}` }))}
              loading={savingLeaderboardLimit}
              disabled={!data || loading || savingLeaderboardLimit}
              onChange={updateLeaderboardLimit}
              style={{ width: 120 }}
            />
            <Typography.Text type="secondary">默认 Top 10，适用于全部周榜和总榜，下次加载榜单时生效。</Typography.Text>
          </Space>
          <Space size="middle" wrap>
            <Typography.Text strong>事件上传</Typography.Text>
            <Switch checked={data?.analyticsEnabled ?? true} loading={switching} onChange={toggleAnalytics} />
            <Tag color={data?.analyticsEnabled === false ? "default" : "green"}>{data?.analyticsEnabled === false ? "已关闭" : "运行中"}</Tag>
            <Typography.Text type="secondary">关闭后客户端不入队，服务端也拒绝写入。</Typography.Text>
          </Space>
          <Space size="middle" wrap>
            <Typography.Text strong>首页新功能通知</Typography.Text>
            <Switch
              checked={data?.featureAnnouncementsEnabled ?? true}
              loading={switchingAnnouncements}
              onChange={toggleFeatureAnnouncements}
            />
            <Tag color={data?.featureAnnouncementsEnabled === false ? "default" : "green"}>
              {data?.featureAnnouncementsEnabled === false ? "已全局关闭" : "展示中"}
            </Tag>
            <Typography.Text type="secondary">关闭后，所有用户下次进入首页时不再显示通知。</Typography.Text>
          </Space>
        </Space>
      </Card>
      <div className="usage-metrics">
        {metricCards.map(([label, value]) => <Card key={label} loading={loading}><Statistic title={label} value={value} suffix="次" /></Card>)}
      </div>
      <div className="usage-two-column">
        <Card title="导出类型" loading={loading}>
          <Space direction="vertical" style={{ width: "100%" }}>
            <Statistic title="单词表" value={exports.wordlist ?? 0} suffix="次" />
            <Statistic title="中文词表" value={exports.chinese ?? 0} suffix="次" />
            <Statistic title="英文词表" value={exports.english ?? 0} suffix="次" />
          </Space>
        </Card>
        <Card title="用户当前主题" loading={loading}>
          <Table
            rowKey={(row) => row.themeId || row.themeName}
            size="small"
            pagination={false}
            dataSource={data?.themes ?? []}
            columns={[{ title: "主题", dataIndex: "themeName" }, { title: "用户数", dataIndex: "users", width: 100 }]}
          />
        </Card>
      </div>
      <GotItActiveTextbooks refreshKey={refreshKey} />
      <Card title="当前教材分布（全部用户）" style={{ marginTop: 16 }} loading={loading}>
        <Typography.Paragraph type="secondary">
          按用户最近同步的当前教材统计，每人只计入一本，包含词汇本，不受上方日期筛选影响。切换教材并同步后归入新教材。
        </Typography.Paragraph>
        <Space size="large" wrap style={{ marginBottom: 16 }}>
          <Statistic title="总用户" value={data?.textbookStats.totalUsers ?? 0} suffix="人" />
          <Statistic title="已选教材" value={data?.textbookStats.selectedUsers ?? 0} suffix="人" />
          <Statistic title="未选择教材" value={data?.textbookStats.unselectedUsers ?? 0} suffix="人" />
          <Statistic title="教材无法识别" value={data?.textbookStats.unknownUsers ?? 0} suffix="人" />
        </Space>
        <Table
          rowKey="key"
          size="small"
          dataSource={data?.textbookStats.textbooks ?? []}
          columns={[
            { title: "出版社 / 词汇系列", dataIndex: "publisherName" },
            { title: "册次", dataIndex: "bookName" },
            { title: "用户数", dataIndex: "users", width: 100, defaultSortOrder: "descend", sorter: (a, b) => a.users - b.users },
            {
              title: "占总用户",
              width: 110,
              render: (_, row) => `${((row.users / (data?.textbookStats.totalUsers || 1)) * 100).toFixed(1)}%`,
            },
          ]}
          pagination={{ pageSize: 10, showSizeChanger: false, showTotal: (total) => `共 ${total} 本教材` }}
          scroll={{ x: 550 }}
          locale={{ emptyText: "暂无已选教材的用户" }}
        />
      </Card>
      <Card title="事件明细（所选日期全天）" style={{ marginTop: 16 }}>
        <Table
          rowKey="id"
          loading={loading}
          dataSource={data?.recentEvents ?? []}
          columns={[
            { title: "时间", dataIndex: "occurredAt", width: 180, render: formatTime },
            { title: "用户", dataIndex: "nickname", width: 150 },
            { title: "事件", dataIndex: "eventName", width: 130, render: (value: string) => gotItEventLabels[value] ?? value },
            { title: "参数", render: (_, row) => usageEventDetails(row) },
          ]}
          pagination={{
            current: page,
            pageSize,
            total: data?.total ?? 0,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50, 100],
            showTotal: (total) => `当天共 ${total} 条`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPageSize === pageSize ? nextPage : 1);
              setPageSize(nextPageSize);
            },
          }}
          scroll={{ x: 850 }}
        />
      </Card>
    </>
  );
}

type GotitLeaderboardMetric = "time" | "words" | "power";
type GotitLeaderboardPeriod = "week" | "total";

interface GotitLeaderboardRow {
  rank: number;
  userId: string;
  nickname: string;
  value: number;
  displayValue: string;
}

interface GotitDailyStatRow {
  statDate: string;
  studySeconds: number;
  studyMinutes: number;
  wordsStudied: number;
}

interface GotitLeaderboardDetail {
  userId: string;
  nickname: string;
  metric: GotitLeaderboardMetric;
  period: GotitLeaderboardPeriod;
  weekKey: string | null;
  weekStart: string | null;
  weekEnd: string | null;
  totalValue: number;
  displayValue: string;
  dailyStats?: GotitDailyStatRow[];
  weeklyPower?: {
    learningPower: number;
    validDictationCount: number;
    activeStudyDays: number;
    lastScoreAt: string | null;
  };
  weeklyBreakdown?: Array<{ weekKey: string; learningPower: number }>;
  masterySamples?: Array<{ wordId: string; firstMasteredAt: string | null }>;
}

const gotitLeaderboardMetricLabels: Record<GotitLeaderboardMetric, string> = {
  time: "学习时长",
  words: "掌握词汇",
  power: "学习力",
};

function GotItLeaderboardStats() {
  const [metric, setMetric] = useState<GotitLeaderboardMetric>("time");
  const [period, setPeriod] = useState<GotitLeaderboardPeriod>("week");
  const [weekKey, setWeekKey] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [weekStart, setWeekStart] = useState<string | null>(null);
  const [weekEnd, setWeekEnd] = useState<string | null>(null);
  const [rows, setRows] = useState<GotitLeaderboardRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editRow, setEditRow] = useState<GotitLeaderboardRow | null>(null);
  const [editDetail, setEditDetail] = useState<GotitLeaderboardDetail | null>(null);
  const [dailyDraft, setDailyDraft] = useState<GotitDailyStatRow[]>([]);
  const [powerDraft, setPowerDraft] = useState({ learningPower: 0, validDictationCount: 0, activeStudyDays: 0 });
  const [masteryTarget, setMasteryTarget] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        metric,
        period,
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (query.trim()) params.set("q", query.trim());
      if (period === "week" && weekKey.trim()) params.set("weekKey", weekKey.trim());
      const data = await api<{
        rows: GotitLeaderboardRow[];
        total: number;
        weekKey: string | null;
        weekStart: string | null;
        weekEnd: string | null;
      }>(`/gotit/leaderboard-stats?${params}`);
      setRows(data.rows);
      setTotal(data.total);
      if (data.weekKey && !weekKey.trim()) setWeekKey(data.weekKey);
      setWeekStart(data.weekStart);
      setWeekEnd(data.weekEnd);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [metric, period, page, query, weekKey]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openEdit(row: GotitLeaderboardRow) {
    setEditRow(row);
    setEditOpen(true);
    setEditLoading(true);
    try {
      const params = new URLSearchParams({ metric, period });
      if (period === "week" && weekKey.trim()) params.set("weekKey", weekKey.trim());
      const detail = await api<GotitLeaderboardDetail>(`/gotit/leaderboard-stats/${row.userId}/detail?${params}`);
      setEditDetail(detail);
      setDailyDraft(detail.dailyStats ?? []);
      setPowerDraft({
        learningPower: detail.weeklyPower?.learningPower ?? detail.totalValue,
        validDictationCount: detail.weeklyPower?.validDictationCount ?? 0,
        activeStudyDays: detail.weeklyPower?.activeStudyDays ?? 0,
      });
      setMasteryTarget(detail.totalValue);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "加载详情失败");
      setEditOpen(false);
    } finally {
      setEditLoading(false);
    }
  }

  async function saveEdit() {
    if (!editRow || !editDetail) return;
    setEditSaving(true);
    try {
      if (metric === "time") {
        for (const day of dailyDraft) {
          await api("/gotit/user-daily-stats", {
            method: "PATCH",
            body: JSON.stringify({
              userId: editRow.userId,
              statDate: day.statDate,
              studySeconds: Math.max(0, Math.floor(day.studyMinutes * 60)),
              wordsStudied: day.wordsStudied,
            }),
          });
        }
      } else if (metric === "power") {
        if (period === "week") {
          await api("/gotit/weekly-learning-power", {
            method: "PATCH",
            body: JSON.stringify({
              userId: editRow.userId,
              weekKey: weekKey.trim() || editDetail.weekKey,
              learningPower: powerDraft.learningPower,
              validDictationCount: powerDraft.validDictationCount,
              activeStudyDays: powerDraft.activeStudyDays,
            }),
          });
        } else {
          message.warning("总榜学力为各周累计，请切换到周榜后修改对应 weekKey 的记录");
          return;
        }
      } else if (masteryTarget !== editDetail.totalValue) {
        await api("/gotit/user-mastery-count", {
          method: "PATCH",
          body: JSON.stringify({
            userId: editRow.userId,
            period,
            weekKey: period === "week" ? (weekKey.trim() || editDetail.weekKey) : undefined,
            targetCount: masteryTarget,
          }),
        });
      }
      message.success("已保存");
      setEditOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : "保存失败");
    } finally {
      setEditSaving(false);
    }
  }

  const periodHint =
    period === "week" && weekStart && weekEnd
      ? `当前周榜：${weekStart} ~ ${weekEnd}${weekKey ? `（${weekKey}）` : ""}`
      : period === "week"
        ? "周榜按上海时区自然周统计"
        : "总榜为历史累计";

  return (
    <>
      <PageHead
        title="课本单词通排行榜数据"
        desc={`查看并修正 ${gotitLeaderboardMetricLabels[metric]} 的${period === "week" ? "周榜" : "总榜"}数据。${periodHint}`}
        extra={
          <Space wrap>
            <Input.Search allowClear placeholder="搜索昵称" onSearch={(v) => { setPage(1); setQuery(v); }} style={{ width: 180 }} />
            {period === "week" ? (
              <Input
                placeholder="周次 YYYY-Www"
                value={weekKey}
                onChange={(e) => setWeekKey(e.target.value)}
                style={{ width: 140 }}
              />
            ) : null}
            <Button onClick={() => void load()}>刷新</Button>
          </Space>
        }
      />
      <Card style={{ marginBottom: 16 }}>
        <Space wrap size={16}>
          <Select<GotitLeaderboardMetric>
            value={metric}
            style={{ width: 140 }}
            options={[
              { value: "time", label: "学习时长" },
              { value: "words", label: "掌握词汇" },
              { value: "power", label: "学习力" },
            ]}
            onChange={(value) => { setMetric(value); setPage(1); }}
          />
          <Select<GotitLeaderboardPeriod>
            value={period}
            style={{ width: 120 }}
            options={[
              { value: "week", label: "周榜" },
              { value: "total", label: "总榜" },
            ]}
            onChange={(value) => { setPeriod(value); setPage(1); }}
          />
        </Space>
      </Card>
      <Table
        rowKey="userId"
        loading={loading}
        dataSource={rows}
        columns={[
          { title: "排名", dataIndex: "rank", width: 72 },
          { title: "昵称", dataIndex: "nickname" },
          {
            title: gotitLeaderboardMetricLabels[metric],
            dataIndex: "displayValue",
            render: (_, row) => (
              <Space>
                <span>{row.displayValue}</span>
                <Tag>{row.value}</Tag>
              </Space>
            ),
          },
          {
            title: "操作",
            width: 96,
            render: (_, row) => (
              <Button type="link" icon={<EditOutlined />} onClick={() => void openEdit(row)}>
                编辑
              </Button>
            ),
          },
        ]}
        pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: setPage, showTotal: (value) => `共 ${value} 条` }}
        scroll={{ x: 720 }}
      />

      <Modal
        title={editRow ? `编辑 ${editRow.nickname} · ${gotitLeaderboardMetricLabels[metric]}` : "编辑数据"}
        open={editOpen}
        onCancel={() => setEditOpen(false)}
        onOk={() => void saveEdit()}
        confirmLoading={editSaving}
        width={720}
        destroyOnClose
      >
        {editLoading || !editDetail ? (
          <Typography.Text type="secondary">加载中...</Typography.Text>
        ) : metric === "time" ? (
          <Space direction="vertical" size={12} style={{ width: "100%" }}>
            <Alert type="info" showIcon message="按日修改 study_seconds。周榜取本周合计，总榜取全部合计。" />
            <Table
              rowKey="statDate"
              size="small"
              pagination={false}
              dataSource={dailyDraft}
              columns={[
                { title: "日期", dataIndex: "statDate", width: 120 },
                {
                  title: "时长(分钟)",
                  dataIndex: "studyMinutes",
                  render: (_, row, index) => (
                    <InputNumber
                      min={0}
                      value={row.studyMinutes}
                      onChange={(value) => {
                        const next = [...dailyDraft];
                        next[index] = { ...row, studyMinutes: Math.max(0, Math.floor(Number(value ?? 0))) };
                        setDailyDraft(next);
                      }}
                    />
                  ),
                },
                {
                  title: "今日单词",
                  dataIndex: "wordsStudied",
                  render: (_, row, index) => (
                    <InputNumber
                      min={0}
                      value={row.wordsStudied}
                      onChange={(value) => {
                        const next = [...dailyDraft];
                        next[index] = { ...row, wordsStudied: Math.max(0, Math.floor(Number(value ?? 0))) };
                        setDailyDraft(next);
                      }}
                    />
                  ),
                },
              ]}
            />
          </Space>
        ) : metric === "power" ? (
          <Space direction="vertical" size={12} style={{ width: "100%" }}>
            {period === "week" ? (
              <>
                <Alert type="info" showIcon message={`修改 week_key = ${weekKey.trim() || editDetail.weekKey} 的 weekly_learning_power 记录。`} />
                <Form layout="vertical">
                  <Form.Item label="学习力">
                    <InputNumber min={0} value={powerDraft.learningPower} onChange={(v) => setPowerDraft((s) => ({ ...s, learningPower: Math.max(0, Math.floor(Number(v ?? 0))) }))} />
                  </Form.Item>
                  <Form.Item label="有效听写次数">
                    <InputNumber min={0} value={powerDraft.validDictationCount} onChange={(v) => setPowerDraft((s) => ({ ...s, validDictationCount: Math.max(0, Math.floor(Number(v ?? 0))) }))} />
                  </Form.Item>
                  <Form.Item label="活跃天数">
                    <InputNumber min={0} value={powerDraft.activeStudyDays} onChange={(v) => setPowerDraft((s) => ({ ...s, activeStudyDays: Math.max(0, Math.floor(Number(v ?? 0))) }))} />
                  </Form.Item>
                </Form>
              </>
            ) : (
              <>
                <Alert type="warning" showIcon message="总榜学力为各周 weekly_learning_power 之和。下方列出最近 24 周，请切到周榜修改对应 weekKey。" />
                <Table
                  rowKey="weekKey"
                  size="small"
                  pagination={false}
                  dataSource={editDetail.weeklyBreakdown ?? []}
                  columns={[
                    { title: "周次", dataIndex: "weekKey" },
                    { title: "学习力", dataIndex: "learningPower" },
                  ]}
                />
              </>
            )}
          </Space>
        ) : (
          <Space direction="vertical" size={12} style={{ width: "100%" }}>
            <Alert
              type="info"
              showIcon
              message={
                period === "week"
                  ? "周榜掌握词汇 = 本周 first_mastered_at 有值的词条数。调低时会删除本周最新掌握的记录。"
                  : "总榜掌握词汇来自 user_progress.mastered_word_ids。调低时会截断数组末尾词条。"
              }
            />
            <Form layout="inline">
              <Form.Item label="当前值">
                <Typography.Text strong>{editDetail.displayValue}</Typography.Text>
              </Form.Item>
              <Form.Item label="目标值">
                <InputNumber min={0} value={masteryTarget} onChange={(v) => setMasteryTarget(Math.max(0, Math.floor(Number(v ?? 0))))} />
              </Form.Item>
            </Form>
            {(editDetail.masterySamples?.length ?? 0) > 0 ? (
              <Table
                rowKey="wordId"
                size="small"
                pagination={false}
                dataSource={editDetail.masterySamples}
                columns={[
                  { title: "词条 ID", dataIndex: "wordId", ellipsis: true },
                  { title: "首次掌握", dataIndex: "firstMasteredAt", render: formatTime },
                ]}
              />
            ) : null}
          </Space>
        )}
      </Modal>
    </>
  );
}

function GotItFeedbacks() {
  const [rows, setRows] = useState<GotItFeedbackRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [replySaving, setReplySaving] = useState(false);
  const [detail, setDetail] = useState<GotItFeedbackDetail | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const load = useCallback(() => {
    setLoading(true);
    api<{ feedbacks: GotItFeedbackRow[]; total: number }>(`/gotit/feedbacks?page=${page}&pageSize=${PAGE_SIZE}`)
      .then((d) => {
        setRows(d.feedbacks);
        setTotal(d.total);
      })
      .catch((e) => message.error(e.message))
      .finally(() => setLoading(false));
  }, [page]);
  useEffect(() => void load(), [load]);

  async function openDetail(id: string) {
    setDetailOpen(true);
    setDetailLoading(true);
    setReplyContent("");
    try {
      const data = await api<{ feedback: GotItFeedbackDetail }>(`/gotit/feedbacks/${id}`);
      setDetail(data.feedback);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "加载失败");
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  async function sendReply() {
    if (!detail) return;
    const content = replyContent.trim();
    if (!content) {
      message.warning("请填写回复内容");
      return;
    }
    setReplySaving(true);
    try {
      const data = await api<{ reply: GotItFeedbackReply }>(`/gotit/feedbacks/${detail.id}/replies`, {
        method: "POST",
        body: JSON.stringify({ content }),
      });
      setDetail((prev) => prev ? { ...prev, replies: [...prev.replies, data.reply] } : prev);
      setReplyContent("");
      message.success("已回复，用户首页将显示新消息");
      void load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : "回复失败");
    } finally {
      setReplySaving(false);
    }
  }

  return (
    <>
      <PageHead title="课本单词通意见反馈" desc="查看用户反馈并回复。用户可在小程序继续追评。" extra={<Button onClick={load}>刷新</Button>} />
      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        columns={[
          { title: "类型", dataIndex: "category", width: 110, render: (v: string) => gotitFeedbackCategoryLabels[v] || v },
          { title: "昵称", dataIndex: "nickname", width: 120 },
          { title: "内容", dataIndex: "content", ellipsis: true },
          {
            title: "状态",
            width: 150,
            render: (_, row) => (
              <Space>
                <Tag color={row.needsReply ? "orange" : "green"}>{row.needsReply ? "待回复" : "已回复"}</Tag>
                {row.userUnread ? <Tag color="red">用户未读</Tag> : null}
              </Space>
            ),
          },
          { title: "回复", dataIndex: "replyCount", width: 72 },
          { title: "最近更新", dataIndex: "updatedAt", width: 168, render: formatTime },
          {
            title: "操作",
            width: 96,
            render: (_, row) => (
              <Button type="link" onClick={() => void openDetail(row.id)}>回复</Button>
            ),
          },
        ]}
        pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: setPage }}
        scroll={{ x: 1080 }}
      />
      <Modal
        title={detail ? `回复 ${detail.nickname}` : "回复反馈"}
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        onOk={() => void sendReply()}
        confirmLoading={replySaving}
        okText="发送回复"
        width={720}
        destroyOnClose
      >
        {detailLoading || !detail ? (
          <Typography.Text type="secondary">加载中...</Typography.Text>
        ) : (
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <Space>
              <Tag>{gotitFeedbackCategoryLabels[detail.category] || detail.category}</Tag>
              <Typography.Text type="secondary">{formatTime(detail.createdAt)}</Typography.Text>
            </Space>
            <Card size="small" title="用户反馈">
              <Typography.Paragraph style={{ marginBottom: 0 }}>{detail.content}</Typography.Paragraph>
            </Card>
            {detail.replies.map((item) => (
              <Card
                key={item.id}
                size="small"
                title={item.sender === "admin" ? "管理员" : "用户"}
                extra={<Typography.Text type="secondary">{formatTime(item.createdAt)}</Typography.Text>}
              >
                <Typography.Paragraph style={{ marginBottom: 0 }}>{item.content}</Typography.Paragraph>
              </Card>
            ))}
            <Input.TextArea
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              maxLength={500}
              showCount
              rows={4}
              placeholder="回复用户（1-500字）"
            />
          </Space>
        )}
      </Modal>
    </>
  );
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!token()) {
      setChecking(false);
      return;
    }
    api<{ user: AuthUser }>("/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => setToken(null))
      .finally(() => setChecking(false));
  }, []);

  if (checking) return <div className="login-screen"><Card>加载中...</Card></div>;
  if (!user) return <LoginPage onLogin={setUser} />;
  return <AdminShell user={user} onLogout={() => setUser(null)} />;
}
