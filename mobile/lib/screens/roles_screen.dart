// pages/RolesSelectorPage.tsx + components/RoleJoinButton.tsx.
import 'dart:async';

import 'package:flutter/cupertino.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../models/models.dart';
import '../services/db.dart';
import '../state/app_state.dart';
import '../theme/palette.dart';
import '../widgets/buttons.dart';
import '../widgets/common.dart';
import '../widgets/dialogs.dart';
import '../widgets/glass_tab_bar.dart' show PingDot;
import '../widgets/page_scaffold.dart';
import '../widgets/role_icons.dart';
import '../widgets/sliding_tabs.dart';

class RolesScreen extends StatefulWidget {
  const RolesScreen({super.key});

  @override
  State<RolesScreen> createState() => _RolesScreenState();
}

/// Every role, only the ones you're in, or only the ones you're not.
/// Instructors also get the roles they run and the ones they own.
enum _Access { all, joined, notJoined, instructing, owned }

class _RolesScreenState extends State<RolesScreen> {
  final _search = TextEditingController();
  _Access _access = _Access.all;
  StreamSubscription<List<StemRequest>>? _requestsSub;
  List<StemRequest> _myRoleRequests = const [];
  StreamSubscription<List<RoleInvite>>? _invitesSub;
  List<RoleInvite> _invites = const [];
  String? _answering;

  @override
  void initState() {
    super.initState();
    // The instructor's own role requests still waiting for an admin
    _requestsSub = Db.myRequestsStream(context.read<AppState>().user!.uid).listen((r) {
      if (mounted) setState(() => _myRoleRequests = r.where((x) => x.type == RequestType.createRole).toList());
    }, onError: (_) {});
    // Invitations to join a role, from its instructors or an admin
    _invitesSub = Db.myInvitesStream(context.read<AppState>().user!.uid).listen((i) {
      if (mounted) setState(() => _invites = i);
    }, onError: (_) {});
  }

  Future<void> _answer(RoleInvite inv, bool accept) async {
    setState(() => _answering = inv.id);
    try {
      await Db.respondToInvite(inv.roleId, accept: accept);
      if (!mounted) return;
      if (accept) {
        showToast(context, 'You joined ${inv.roleName}');
        context.push('/roles/${inv.roleId}');
      }
    } on FirebaseFunctionsException catch (e) {
      if (!mounted) return;
      final message = e.code == 'internal' ? "Couldn't answer the invitation. Please try again." : (e.message ?? 'Something went wrong.');
      showToast(context, message, error: true);
    } catch (_) {
      if (mounted) showToast(context, "Couldn't answer the invitation. Please try again.", error: true);
    } finally {
      if (mounted) setState(() => _answering = null);
    }
  }

  Widget _invitesSection(BuildContext context) => Container(
    margin: const EdgeInsets.only(top: 12),
    padding: const EdgeInsets.only(top: 24),
    decoration: BoxDecoration(
      border: Border(top: BorderSide(color: Palette.resolve(context, Palette.gray100))),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Heading('Invitations', size: 16),
        const SizedBox(height: 2),
        Muted("You've been invited to join ${_invites.length == 1 ? 'this role' : 'these roles'}."),
        for (final inv in _invites) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Palette.resolve(context, Palette.blue50),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Palette.resolve(context, Palette.navActive).withValues(alpha: .35)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(color: Palette.resolve(context, Palette.blue600), borderRadius: BorderRadius.circular(12)),
                      child: Icon(
                        inv.asInstructor ? FontAwesomeIcons.chalkboardUser.data : FontAwesomeIcons.envelopeOpenText.data,
                        size: 16,
                        color: const Color(0xFFFFFFFF),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            inv.roleName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontWeight: FontWeight.w600, color: Palette.label(context)),
                          ),
                          Muted(
                            '${inv.invitedByName.isEmpty ? 'An instructor' : inv.invitedByName} invited you as ${inv.asInstructor ? 'an instructor' : 'a member'}',
                            size: 13,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: AppButton(
                        label: 'Accept',
                        style: AppButtonStyle.green,
                        size: AppButtonSize.full,
                        loading: _answering == inv.id,
                        onPressed: () => _answer(inv, true),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: AppButton(
                        label: 'Decline',
                        style: AppButtonStyle.gray,
                        size: AppButtonSize.full,
                        onPressed: _answering == inv.id ? null : () => _answer(inv, false),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ],
    ),
  );

  @override
  void dispose() {
    _search.dispose();
    _requestsSub?.cancel();
    _invitesSub?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final uid = app.user!.uid;
    // Invite-only roles are hidden from everyone except their members, staff, and people invited to (or who already asked to join) them
    final listed = app.roles
        .where(
          (r) =>
              !r.isGlobal &&
              (!r.inviteOnly ||
                  r.members.contains(uid) ||
                  app.canManage(r) ||
                  r.pendingRequests.contains(uid) ||
                  _invites.any((inv) => inv.roleId == r.id)),
        )
        .toList();
    final joined = listed.where((r) => r.members.contains(uid)).length;
    bool runs(Role r) => r.instructors.contains(uid);
    bool owns(Role r) => runs(r) && r.owner == uid;
    final isInstructor = app.access == AccessLevel.instructor;
    // Back to All if they stopped being an instructor while a staff-only filter was on
    final access = !isInstructor && (_access == _Access.instructing || _access == _Access.owned) ? _Access.all : _access;
    final term = _search.text.trim().toLowerCase();
    final roles = listed.where((r) {
      final isMember = r.members.contains(uid);
      if (access == _Access.joined && !isMember) return false;
      if (access == _Access.notJoined && isMember) return false;
      // Instructing is the roles they run but don't own; owned ones are only under Owned
      if (access == _Access.instructing && (!runs(r) || owns(r))) return false;
      if (access == _Access.owned && !owns(r)) return false;
      return term.isEmpty || r.name.toLowerCase().contains(term) || r.purpose.toLowerCase().contains(term);
    }).toList();
    final todo = app.incompletePerRole;
    final attention = app.adminAttentionPerRole;

    return PageScaffold(
      title: 'Available Roles',
      subtitle: 'Select a role to join and start earning points.',
      spacing: 12,
      children: [
        // Search and the joined / not joined filter
        if (listed.isNotEmpty || app.access != AccessLevel.user) ...[
          Row(
            children: [
              Expanded(
                child: AppTextField(controller: _search, placeholder: 'Search roles...', onChanged: (_) => setState(() {})),
              ),
              // Instructors and admins: create a role (admins) or ask for one (instructors)
              if (app.access != AccessLevel.user) ...[
                const SizedBox(width: 8),
                Semantics(
                  button: true,
                  label: app.isAdmin ? 'Create a role' : 'Request a new role',
                  child: Pressable(
                    onPressed: () => showModalCard<void>(context, builder: (_) => const _CreateRoleCard()),
                    child: Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(color: Palette.resolve(context, Palette.blue600), borderRadius: BorderRadius.circular(12)),
                      child: Icon(FontAwesomeIcons.plus.data, size: 16, color: const Color(0xFFFFFFFF)),
                    ),
                  ),
                ),
              ],
            ],
          ),
          if (listed.isNotEmpty)
            SlidingTabs<_Access>(
              tabs: [
                SlidingTab(_Access.all, 'All', count: listed.length, countColor: Palette.gray400),
                SlidingTab(_Access.joined, 'Joined', count: joined, countColor: Palette.blue600),
                SlidingTab(_Access.notJoined, 'Not Joined', count: listed.length - joined, countColor: Palette.gray400),
                if (isInstructor) ...[
                  SlidingTab(
                    _Access.instructing,
                    'Instructing',
                    count: listed.where((r) => runs(r) && !owns(r)).length,
                    countColor: const Color(0xFF7C3AED),
                  ),
                  SlidingTab(_Access.owned, 'Owned', count: listed.where(owns).length, countColor: const Color(0xFFD97706)),
                ],
              ],
              selected: access,
              onChanged: (v) => setState(() => _access = v),
            ),
        ],
        if (roles.isEmpty)
          EmptyState(
            listed.isEmpty
                ? 'No roles available at the moment.'
                : term.isNotEmpty
                ? 'No roles match "${_search.text.trim()}".'
                : access == _Access.joined
                ? "You haven't joined any roles yet."
                : access == _Access.instructing
                ? "You aren't running any roles you don't own."
                : access == _Access.owned
                ? "You don't own any roles yet."
                : "You're in every role.",
          )
        else
          for (var i = 0; i < roles.length; i++)
            FadeSlideIn(
              key: ValueKey(roles[i].id),
              delay: stagger(i),
              dx: -30,
              offset: 0,
              child: _RoleRow(
                role: roles[i],
                uid: uid,
                isAdmin: app.isAdmin,
                isCurrent: app.userData?.currentRole == roles[i].id,
                todoCount: !app.canManage(roles[i]) && (app.userData?.roles.any((r) => r.id == roles[i].id) ?? false)
                    ? (todo[roles[i].id] ?? 0)
                    : 0,
                needsAttention: (attention[roles[i].id] ?? 0) > 0,
              ),
            ),
        // Invitations, under the list and above creating a role
        if (_invites.isNotEmpty) _invitesSection(context),
        // Role requests this instructor sent, still waiting for an admin
        if (!app.isAdmin && app.access != AccessLevel.user && _myRoleRequests.isNotEmpty)
          Container(
            margin: const EdgeInsets.only(top: 12),
            padding: const EdgeInsets.only(top: 24),
            decoration: BoxDecoration(
              border: Border(top: BorderSide(color: Palette.resolve(context, Palette.gray100))),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const SectionLabel('Waiting for an admin', size: 12, padding: EdgeInsets.only(bottom: 8)),
                for (final r in _myRoleRequests)
                  Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: Palette.fill(context),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: Palette.separator(context)),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            r.roleName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: Palette.label(context)),
                          ),
                        ),
                        LinkText('Withdraw', size: 13, onPressed: () => Db.deleteRequest(r.id)),
                      ],
                    ),
                  ),
              ],
            ),
          ),
      ],
    );
  }
}

/// The + menu: admins name a new role and create it; instructors name it, say
/// what it's for and send it to an admin.
class _CreateRoleCard extends StatefulWidget {
  const _CreateRoleCard();

  @override
  State<_CreateRoleCard> createState() => _CreateRoleCardState();
}

class _CreateRoleCardState extends State<_CreateRoleCard> {
  final _name = TextEditingController();
  final _purpose = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    _purpose.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final app = context.read<AppState>();
    final name = _name.text.trim();
    if (name.isEmpty) return;
    if (!app.isAdmin && _purpose.text.trim().isEmpty) {
      await alertDialog(context, title: 'Purpose needed', message: 'Please describe what this role is for, so an admin can review it.');
      return;
    }
    setState(() => _busy = true);
    try {
      if (app.isAdmin) {
        await Db.createRole(name);
      } else {
        await Db.requestRoleCreation(app.user!.uid, app.userData?.name ?? '', name, _purpose.text);
      }
    } catch (_) {
      if (mounted) {
        setState(() => _busy = false);
        showToast(context, "Couldn't send that. Please try again.", error: true);
      }
      return;
    }
    if (!mounted) return;
    final overlay = Overlay.of(context, rootOverlay: true);
    Navigator.pop(context);
    showCenterNotice(
      overlay,
      title: app.isAdmin ? 'Role created' : 'Request sent',
      message: app.isAdmin ? '"$name" is ready.' : 'An admin will review "$name".',
    );
  }

  @override
  Widget build(BuildContext context) {
    final isAdmin = context.read<AppState>().isAdmin;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Heading(isAdmin ? 'Create a Role' : 'Request a New Role', size: 18),
        const SizedBox(height: 4),
        Muted(
          isAdmin
              ? 'Give the new role a name. You can change it later.'
              : "An admin reviews it first. Once approved, you'll run the new role as its instructor.",
          size: 13,
        ),
        const SizedBox(height: 16),
        AppTextField(
          controller: _name,
          placeholder: 'Role name',
          maxLength: 32,
          autofocus: true,
          textInputAction: isAdmin ? TextInputAction.done : TextInputAction.next,
          onSubmitted: isAdmin ? (_) => _submit() : null,
        ),
        // Admins create roles directly, so only instructors explain what a role is for
        if (!isAdmin) ...[
          const SizedBox(height: 10),
          AppTextField(controller: _purpose, placeholder: 'What is this role for?', maxLines: 3, maxLength: 500),
        ],
        const SizedBox(height: 16),
        Row(
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            AppButton(
              label: 'Cancel',
              style: AppButtonStyle.gray,
              size: AppButtonSize.sm,
              onPressed: _busy ? null : () => Navigator.pop(context),
            ),
            const SizedBox(width: 8),
            AppButton(label: isAdmin ? 'Create' : 'Send Request', size: AppButtonSize.sm, loading: _busy, onPressed: _submit),
          ],
        ),
      ],
    );
  }
}

class _RoleRow extends StatelessWidget {
  const _RoleRow({
    required this.role,
    required this.uid,
    required this.isAdmin,
    required this.isCurrent,
    required this.todoCount,
    required this.needsAttention,
  });

  final Role role;
  final String uid;
  final bool isAdmin;
  final bool isCurrent;
  final int todoCount;
  final bool needsAttention;

  @override
  Widget build(BuildContext context) {
    final isMember = role.members.contains(uid);
    // Admins and the role's instructors are in every member list but don't take part
    final app = context.watch<AppState>();
    final memberCount = role.members.where((m) => !app.isStaff(role, m)).length;
    final requested = role.pendingRequests.contains(uid);
    void enter() => context.push('/roles/${role.id}');

    final action = _JoinPill(role: role, uid: uid, isMember: isMember, isAdmin: isAdmin, requested: requested, onOpen: enter);

    return Stack(
      clipBehavior: Clip.none,
      children: [
        Pressable(
          scale: .98,
          onPressed: isMember ? enter : null,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            decoration: BoxDecoration(
              color: isCurrent ? Palette.resolve(context, Palette.blue50) : Palette.card(context),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: isCurrent ? const Color(0xFF60A5FA) : Palette.separator(context)),
            ),
            child: Row(
              children: [
                // The role's own icon; filled in, with a star, for your current role. The badge
                // in its corner says who can join: a globe (public) or a lock (invite only).
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    RoleIconBadge.of(role, solid: isCurrent),
                    if (isCurrent)
                      Positioned(
                        top: -6,
                        right: -6,
                        child: Container(
                          width: 20,
                          height: 20,
                          decoration: BoxDecoration(
                            color: const Color(0xFFFBBF24),
                            shape: BoxShape.circle,
                            border: Border.all(color: Palette.card(context), width: 2),
                          ),
                          child: Icon(FontAwesomeIcons.star.data, size: 8, color: const Color(0xFFFFFFFF)),
                        ),
                      ),
                    Positioned(
                      bottom: -6,
                      right: -6,
                      child: _AccessBadge(
                        inviteOnly: role.inviteOnly,
                        ring: isCurrent ? Palette.resolve(context, Palette.blue50) : Palette.card(context),
                      ),
                    ),
                  ],
                ),
                const SizedBox(width: 14),
                // Takes all the leftover width, so the action always sits flush right
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Flexible(
                            child: Text(
                              role.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(fontWeight: FontWeight.w600, color: Palette.label(context)),
                            ),
                          ),
                          if (needsAttention) ...[const SizedBox(width: 8), const PingDot(size: 10)],
                        ],
                      ),
                      const SizedBox(height: 2),
                      Text(
                        role.purpose.trim().isNotEmpty ? role.purpose.trim() : '$memberCount member${memberCount == 1 ? '' : 's'}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: 13, color: Palette.secondary(context)),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                action,
              ],
            ),
          ),
        ),
        if (todoCount > 0) Positioned(top: -8, right: -8, child: CountBadge(todoCount)),
      ],
    );
  }
}

/// A globe (public: anyone can find it and ask to join) or a lock (invite only),
/// in the corner of a role's icon.
class _AccessBadge extends StatelessWidget {
  const _AccessBadge({required this.inviteOnly, required this.ring});

  final bool inviteOnly;

  /// The card behind it, so the badge looks cut out of the icon
  final Color ring;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: inviteOnly ? 'Invite only' : 'Public',
      child: Container(
        width: 20,
        height: 20,
        decoration: BoxDecoration(
          color: inviteOnly ? const Color(0xFF4B5563) : Palette.green600,
          shape: BoxShape.circle,
          border: Border.all(color: ring, width: 2),
        ),
        child: Icon((inviteOnly ? FontAwesomeIcons.lock : FontAwesomeIcons.earthAmericas).data, size: 8, color: const Color(0xFFFFFFFF)),
      ),
    );
  }
}

/// RoleJoinButton.tsx: Open for members, Join for admins, Request to Join for
/// everyone else, and Requested (tap to withdraw) while a request is waiting.
class _JoinPill extends StatefulWidget {
  const _JoinPill({
    required this.role,
    required this.uid,
    required this.isMember,
    required this.isAdmin,
    required this.requested,
    required this.onOpen,
  });

  final Role role;
  final String uid;
  final bool isMember;
  final bool isAdmin;
  final bool requested;
  final VoidCallback onOpen;

  @override
  State<_JoinPill> createState() => _JoinPillState();
}

class _JoinPillState extends State<_JoinPill> {
  bool _busy = false;

  Future<void> _run(Future<void> Function() action) async {
    setState(() => _busy = true);
    try {
      await action();
    } catch (_) {
      if (mounted) showToast(context, "That didn't go through. Please try again.", error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _withdraw() async {
    final ok = await confirmDialog(
      context,
      title: 'Withdraw Request?',
      message: 'Withdraw your request to join ${widget.role.name}?',
      confirmLabel: 'Withdraw',
      destructive: true,
    );
    if (ok) await _run(() => Db.withdrawJoinRequest(widget.role.id, widget.uid));
  }

  Widget _pill(
    BuildContext context, {
    required String label,
    required IconData icon,
    required Color fg,
    required Color bg,
    Color? border,
    bool iconAfter = false,
    VoidCallback? onTap,
  }) {
    final iconWidget = _busy ? CupertinoActivityIndicator(radius: 6, color: fg) : Icon(icon, size: 11, color: fg);
    return Pressable(
      onPressed: _busy ? null : onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(999),
          border: border == null ? null : Border.all(color: border),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (!iconAfter) ...[iconWidget, const SizedBox(width: 6)],
            Text(
              label,
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: fg),
            ),
            if (iconAfter) ...[const SizedBox(width: 6), iconWidget],
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final blue = Palette.resolve(context, Palette.blue600);
    const white = Color(0xFFFFFFFF);
    if (widget.isMember) {
      return _pill(
        context,
        label: 'Open',
        icon: FontAwesomeIcons.arrowRight.data,
        iconAfter: true,
        fg: Palette.resolve(context, Palette.navActive),
        bg: Palette.resolve(context, Palette.blue50),
        onTap: widget.onOpen,
      );
    }
    if (widget.isAdmin) {
      return _pill(
        context,
        label: _busy ? 'Joining...' : 'Join',
        icon: FontAwesomeIcons.plus.data,
        fg: white,
        bg: blue,
        onTap: () => _run(() => Db.joinAsAdmin(widget.role, widget.uid)),
      );
    }
    if (widget.requested) {
      const amber = Color(0xFFD97706);
      return _pill(
        context,
        label: 'Requested',
        icon: CupertinoIcons.hourglass,
        fg: Palette.resolve(context, amber),
        bg: amber.withValues(alpha: Palette.isDark(context) ? .18 : .1),
        border: amber.withValues(alpha: .35),
        onTap: _withdraw,
      );
    }
    // Invite-only roles take no join requests: people answer their invitation instead
    if (widget.role.inviteOnly) {
      return Text(
        'Invite only',
        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: Palette.tertiary(context)),
      );
    }
    return _pill(
      context,
      label: _busy ? 'Sending...' : 'Request to Join',
      icon: FontAwesomeIcons.paperPlane.data,
      fg: white,
      bg: blue,
      onTap: () => _run(() => Db.requestToJoin(widget.role.id, widget.uid)),
    );
  }
}
