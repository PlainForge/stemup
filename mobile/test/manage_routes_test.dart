// Admin, Instructor and Manage Role are menus whose buttons open their own
// pages: every page's path has to land on the right screen, with the menu
// underneath it to go back to.
import 'package:flutter/cupertino.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:stemup/router.dart';
import 'package:stemup/screens/role_admin.dart';
import 'package:stemup/state/app_state.dart';
import 'package:stemup/widgets/menu_button.dart';

void main() {
  late GoRouter router;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    router = buildRouter(AppState(await SharedPreferences.getInstance(), authChanges: const Stream.empty()));
  });

  /// The route patterns stacked for [path], outermost first.
  List<String> stack(String path) {
    final out = <String>[];
    // ignore: invalid_use_of_internal_member
    router.configuration.findMatch(Uri.parse(path)).visitRouteMatches((m) {
      final r = m.route;
      if (r is GoRoute) out.add(r.path);
      return true;
    });
    return out;
  }

  Map<String, String> params(String path) => router.configuration.findMatch(Uri.parse(path)).pathParameters;

  testWidgets('each managing page sits on top of its menu', (tester) async {
    expect(stack('/admin'), ['/admin']);
    expect(stack('/admin/users'), ['/admin', ':page']);
    expect(stack('/admin/roles'), ['/admin', ':page']);
    expect(stack('/instructor/requests'), ['/instructor', ':page']);
    expect(stack('/admin/users/u1'), ['/admin', 'users/:uid']);
    expect(stack('/admin/inactive/b1'), ['/admin', 'inactive/:id']);

    for (final base in ['/admin', '/instructor']) {
      expect(stack('$base/roles/r1'), [base, 'roles/:id']);
      for (final p in RoleAdminPage.values) {
        expect(stack('$base/roles/r1/${p.name}'), [base, 'roles/:id', ':page']);
        expect(params('$base/roles/r1/${p.name}'), {'id': 'r1', 'page': p.name});
      }
      expect(stack('$base/roles/r1/config/icon'), [base, 'roles/:id', ':page', ':section']);
      expect(params('$base/roles/r1/config/icon'), {'id': 'r1', 'page': 'config', 'section': 'icon'});
      expect(stack('$base/roles/r1/members/u1'), [base, 'roles/:id', 'members/:uid']);
    }
  });

  testWidgets('menu buttons fit a narrow phone with large text', (tester) async {
    tester.view.physicalSize = const Size(320, 568);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    var opened = false;
    await tester.pumpWidget(
      CupertinoApp(
        home: MediaQuery(
          data: const MediaQueryData(size: Size(320, 568), textScaler: TextScaler.linear(1.6)),
          child: CupertinoPageScaffold(
            child: ListView(
              children: [
                MenuButton(
                  label: 'Members',
                  hint: '128 members · Invite people and see their stats',
                  icon: CupertinoIcons.person_2_fill,
                  badge: 128,
                  onPressed: () => opened = true,
                ),
                MenuButton(label: 'Delete Role', hint: 'Permanent', icon: CupertinoIcons.trash, danger: true, onPressed: () {}),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('Members'));
    await tester.pump(const Duration(seconds: 1));
    expect(opened, isTrue);
    expect(find.text('128'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
