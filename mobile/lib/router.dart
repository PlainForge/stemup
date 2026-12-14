// Routes mirror src/Routes.tsx. The five main sections are StatefulShellRoute
// branches, so each tab keeps its own navigation stack (and scroll position)
// while you switch between them, as iOS tab bars do.
import 'package:flutter/cupertino.dart';
import 'package:go_router/go_router.dart';

import 'screens/admin_screen.dart';
import 'widgets/motion.dart';
import 'screens/admin_user_screen.dart';
import 'screens/alumni_batch_screen.dart';
import 'screens/auth_screens.dart';
import 'screens/chat_screens.dart';
import 'screens/home_screen.dart';
import 'screens/instructor_screen.dart';
import 'screens/role_member_screen.dart';
import 'screens/role_screen.dart';
import 'screens/roles_screen.dart';
import 'screens/settings_screen.dart';
import 'screens/tasks_screen.dart';
import 'screens/user_screen.dart';
import 'screens/shell.dart';
import 'state/app_state.dart';
import 'widgets/page_scaffold.dart';

Page<void> _page(Widget child, GoRouterState state) => AppPage<void>(key: state.pageKey, child: child);

/// Managing one role, under Admin or Instructor: its menu, each of the menu's
/// pages, and the Config page's own pages.
GoRoute _manageRoute({required bool instructor}) {
  Page<void> screen(GoRouterState s) => _page(
    AdminRoleScreen(
      roleId: s.pathParameters['id']!,
      instructorMode: instructor,
      page: s.pathParameters['page'],
      section: s.pathParameters['section'],
    ),
    s,
  );
  return GoRoute(
    path: 'roles/:id',
    pageBuilder: (_, s) => screen(s),
    routes: [
      _memberRoute,
      GoRoute(
        path: ':page',
        pageBuilder: (_, s) => screen(s),
        routes: [GoRoute(path: ':section', pageBuilder: (_, s) => screen(s))],
      ),
    ],
  );
}

/// Anyone's page, under whichever tab it was opened from (admins see their admin user page).
final _userRoute = GoRoute(
  path: 'users/:uid',
  pageBuilder: (_, s) => _page(UserScreen(uid: s.pathParameters['uid']!), s),
);

/// A role member's page, under both the role page and the admin role page.
final _memberRoute = GoRoute(
  path: 'members/:uid',
  pageBuilder: (_, s) => _page(RoleMemberScreen(roleId: s.pathParameters['id']!, uid: s.pathParameters['uid']!), s),
);

const _authPaths = {'/splash', '/login', '/register', '/verify'};
const _adminPrefixes = ['/admin'];

GoRouter buildRouter(AppState app) => GoRouter(
  initialLocation: '/splash',
  refreshListenable: app,
  redirect: (context, state) {
    final loc = state.matchedLocation;
    if (app.initializing) return loc == '/splash' ? null : '/splash';
    if (app.user == null) return loc == '/login' || loc == '/register' ? null : '/login';
    if (app.needsVerification) return loc == '/verify' ? null : '/verify';

    // Signed in: leaving the auth screens lands on the user's current role, like the web app
    if (_authPaths.contains(loc)) {
      final role = app.userData?.currentRole ?? '';
      return role.isEmpty ? '/' : '/roles/$role';
    }
    // Alumni and Old Users became the Admin tab's Inactive Users
    if (loc.startsWith('/alumni') || loc.startsWith('/old-users')) return '/admin/inactive';
    // Links shared with the web app name a managing page as ?tab=; here each one has its own path
    final tab = state.uri.queryParameters['tab'] ?? '';
    if (RegExp(r'^\w+$').hasMatch(tab) && RegExp(r'^/(admin|instructor)(/roles/[^/]+)?$').hasMatch(loc)) return '$loc/$tab';
    if (!app.isAdmin && app.admins.isNotEmpty && _adminPrefixes.any(loc.startsWith)) return '/';
    // The Instructor tab is for Instructors; admins get the same views on the Admin tab
    if (loc.startsWith('/instructor') && app.admins.isNotEmpty) {
      if (app.isAdmin) return loc.replaceFirst('/instructor', '/admin');
      if (!app.isInstructor) return '/';
    }
    return null;
  },
  routes: [
    GoRoute(path: '/splash', pageBuilder: (_, s) => _page(const LoadingView(), s)),
    GoRoute(path: '/login', pageBuilder: (_, s) => _page(const LoginScreen(), s)),
    GoRoute(path: '/register', pageBuilder: (_, s) => _page(const RegisterScreen(), s)),
    GoRoute(path: '/verify', pageBuilder: (_, s) => _page(const VerifyEmailScreen(), s)),
    // Group chats and task threads open full screen, above the tab bar (and are where their notifications land)
    GoRoute(
      path: '/chat/:roleId',
      pageBuilder: (_, s) => _page(RoleChatScreen(roleId: s.pathParameters['roleId']!), s),
    ),
    GoRoute(
      path: '/thread/:taskId',
      pageBuilder: (_, s) => _page(TaskThreadScreen(taskId: s.pathParameters['taskId']!), s),
    ),
    StatefulShellRoute(
      builder: (context, state, shell) => AppShell(shell: shell),
      navigatorContainerBuilder: (context, shell, children) => FadingBranchContainer(currentIndex: shell.currentIndex, children: children),
      branches: [
        StatefulShellBranch(
          routes: [
            GoRoute(path: '/', pageBuilder: (_, s) => _page(const HomeScreen(), s), routes: [_userRoute]),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/roles',
              pageBuilder: (_, s) => _page(const RolesScreen(), s),
              routes: [
                _userRoute,
                GoRoute(
                  path: ':id',
                  pageBuilder: (_, s) => _page(RoleScreen(roleId: s.pathParameters['id']!), s),
                  routes: [_memberRoute],
                ),
              ],
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/admin',
              pageBuilder: (_, s) => _page(const AdminScreen(), s),
              routes: [
                _manageRoute(instructor: false),
                GoRoute(
                  path: 'users/:uid',
                  pageBuilder: (_, s) => _page(AdminUserScreen(uid: s.pathParameters['uid']!), s),
                ),
                GoRoute(
                  path: 'inactive/:id',
                  pageBuilder: (_, s) => _page(AlumniBatchScreen(batchId: s.pathParameters['id']!), s),
                ),
                // Requests, Users, Instructors, ... (after the longer paths above)
                GoRoute(
                  path: ':page',
                  pageBuilder: (_, s) => _page(AdminScreen(page: s.pathParameters['page']), s),
                ),
              ],
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/settings',
              pageBuilder: (_, s) => _page(const SettingsScreen(), s),
              routes: [
                _userRoute,
                GoRoute(
                  path: ':section',
                  pageBuilder: (_, s) => _page(SettingsScreen(section: s.pathParameters['section']), s),
                ),
              ],
            ),
          ],
        ),
        // Shown between Admin and Settings in the tab bar (see shell.dart)
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/instructor',
              pageBuilder: (_, s) => _page(const InstructorScreen(), s),
              routes: [
                _userRoute,
                _manageRoute(instructor: true),
                GoRoute(
                  path: ':page',
                  pageBuilder: (_, s) => _page(InstructorScreen(page: s.pathParameters['page']), s),
                ),
              ],
            ),
          ],
        ),
        // Every task you've been given, across your roles (users and instructors; shown after Roles)
        StatefulShellBranch(
          routes: [
            GoRoute(path: '/tasks', pageBuilder: (_, s) => _page(const TasksScreen(), s), routes: [_userRoute]),
          ],
        ),
      ],
    ),
  ],
);
