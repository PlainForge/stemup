// Port of components/BugReport.tsx: a Bug Report and a Feature Request button in
// Settings > App, each with its own popup. Members send them; admins read and
// dismiss each kind from its own list.
import 'dart:io' show Platform;

import 'package:flutter/cupertino.dart';
import 'package:flutter/services.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../models/models.dart';
import '../services/db.dart';
import '../state/app_state.dart';
import '../theme/palette.dart';
import '../widgets/buttons.dart';
import '../widgets/common.dart';
import '../widgets/dialogs.dart';

/// Opens the popup for [type]: the form for members, the list for admins.
Future<void> showFeedbackSheet(BuildContext context, FeedbackType type) => showModalCard<void>(
  context,
  maxWidth: 480,
  padding: EdgeInsets.zero,
  builder: (ctx) => ctx.read<AppState>().isAdmin ? _Inbox(type: type) : _Form(type: type),
);

/// Each kind's look and words (lib/feedbackLook.ts on the web). Bugs are red, features amber.
class _Look {
  const _Look({
    required this.icon,
    required this.title,
    required this.adminTitle,
    required this.hint,
    required this.adminHint,
    required this.fg,
    required this.gradient,
  });

  final IconData icon;
  final String title;
  final String adminTitle;
  final String hint;
  final String adminHint;
  final Color fg;
  final List<Color> gradient;

  Color tint(BuildContext context) => fg.withValues(alpha: Palette.isDark(context) ? .18 : .12);
}

_Look _look(FeedbackType t) => switch (t) {
  FeedbackType.bug => _Look(
    icon: FontAwesomeIcons.bug.data,
    title: 'Bug Report',
    adminTitle: 'Bug Reports',
    hint: 'Something broken or not working right? Tell us.',
    adminHint: 'What members say is broken',
    fg: const Color(0xFFDC2626),
    gradient: const [Color(0xFFEF4444), Color(0xFFF43F5E)],
  ),
  FeedbackType.feature => _Look(
    icon: FontAwesomeIcons.lightbulb.data,
    title: 'Feature Request',
    adminTitle: 'Feature Requests',
    hint: 'Have an idea that would make StemUp better?',
    adminHint: 'Ideas members would like to see',
    fg: const Color(0xFFD97706),
    gradient: const [Color(0xFFFBBF24), Color(0xFFF97316)],
  ),
};

/// The two big buttons in Settings > App.
class FeedbackButtons extends StatelessWidget {
  const FeedbackButtons({super.key});

  @override
  Widget build(BuildContext context) {
    final admin = context.select<AppState, bool>((a) => a.isAdmin);
    return Column(
      children: [
        for (final t in FeedbackType.values) ...[
          if (t != FeedbackType.values.first) const SizedBox(height: 10),
          _BigButton(type: t, admin: admin),
        ],
      ],
    );
  }
}

class _BigButton extends StatelessWidget {
  const _BigButton({required this.type, required this.admin});

  final FeedbackType type;
  final bool admin;

  @override
  Widget build(BuildContext context) {
    final look = _look(type);
    return Semantics(
      button: true,
      label: admin ? look.adminTitle : look.title,
      child: Pressable(
        scale: .97,
        onPressed: () => showFeedbackSheet(context, type),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [look.tint(context), Palette.card(context).withValues(alpha: 0)],
            ),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: look.fg.withValues(alpha: .3)),
          ),
          child: Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(color: look.tint(context), borderRadius: BorderRadius.circular(16)),
                child: Icon(look.icon, size: 20, color: look.fg),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      admin ? look.adminTitle : look.title,
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Palette.label(context)),
                    ),
                    const SizedBox(height: 2),
                    Muted(admin ? look.adminHint : look.hint, size: 13),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Icon(CupertinoIcons.chevron_right, size: 16, color: Palette.tertiary(context)),
            ],
          ),
        ),
      ),
    );
  }
}

/// The colored strip, icon, title and close button at the top of each popup.
class _Header extends StatelessWidget {
  const _Header({required this.type, required this.title, required this.hint, this.trailing});

  final FeedbackType type;
  final String title;
  final String hint;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final look = _look(type);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          height: 6,
          decoration: BoxDecoration(gradient: LinearGradient(colors: look.gradient)),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 18, 12, 14),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              TweenAnimationBuilder<double>(
                tween: Tween(begin: 0, end: 1),
                duration: const Duration(milliseconds: 520),
                curve: Curves.elasticOut,
                builder: (_, v, child) => Transform.rotate(
                  angle: (1 - v) * -.25,
                  child: Transform.scale(scale: .8 + .2 * v, child: child),
                ),
                child: Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(color: look.tint(context), borderRadius: BorderRadius.circular(14)),
                  child: Icon(look.icon, size: 18, color: look.fg),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [Heading(title, size: 18), const SizedBox(height: 2), Muted(hint, size: 13)],
                ),
              ),
              ?trailing,
              CupertinoButton(
                padding: EdgeInsets.zero,
                minimumSize: const Size(36, 36),
                borderRadius: BorderRadius.circular(18),
                onPressed: () => Navigator.pop(context),
                child: Semantics(
                  label: 'Close',
                  button: true,
                  child: FaIcon(FontAwesomeIcons.xmark, size: 16, color: Palette.resolve(context, Palette.gray400)),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Label extends StatelessWidget {
  const _Label(this.text, {this.optional = false});

  final String text;
  final bool optional;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 6),
    child: Text.rich(
      TextSpan(
        text: text,
        style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: Palette.label(context)),
        children: [
          if (optional)
            TextSpan(
              text: '  Optional',
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w400, color: Palette.tertiary(context)),
            ),
        ],
      ),
    ),
  );
}

/// Where a bug report came from: the app, the iOS version and the screen size.
String _device(BuildContext context) {
  final size = MediaQuery.sizeOf(context);
  final os = Platform.isIOS ? 'iOS ${Platform.operatingSystemVersion.split(' ').skip(1).take(1).join()}'.trim() : Platform.operatingSystem;
  return ['iOS app', os, '${size.width.round()}×${size.height.round()}'].join(' · ');
}

/// A member's bug report or feature request. Each has its own questions.
class _Form extends StatefulWidget {
  const _Form({required this.type});

  final FeedbackType type;

  @override
  State<_Form> createState() => _FormState();
}

class _FormState extends State<_Form> {
  final _title = TextEditingController();
  final _main = TextEditingController();
  final _extra = TextEditingController();
  bool _busy = false;

  bool get _bug => widget.type == FeedbackType.bug;

  @override
  void dispose() {
    _title.dispose();
    _main.dispose();
    _extra.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final user = context.read<AppState>().user;
    final title = _title.text.trim();
    final main = _main.text.trim();
    final extra = _extra.text.trim();
    if (user == null) return;
    if (title.isEmpty || main.isEmpty) {
      showToast(context, _bug ? 'Add what went wrong and what happened.' : 'Add your idea and what it should do.', error: true);
      return;
    }
    // One description, with the optional answer under its own heading (same as the web)
    final desc = extra.isEmpty ? main : '$main\n\n${_bug ? 'Steps to make it happen' : 'How it would help'}:\n$extra';
    setState(() => _busy = true);
    try {
      await Db.submitBug(
        type: widget.type,
        title: title.length > 150 ? title.substring(0, 150) : title,
        desc: desc.length > 4000 ? desc.substring(0, 4000) : desc,
        email: user.email ?? '',
        uid: user.uid,
        device: _bug ? _device(context) : null,
      );
    } catch (_) {
      if (mounted) {
        setState(() => _busy = false);
        showToast(context, "Couldn't send it. Please try again.", error: true);
      }
      return;
    }
    if (!mounted) return;
    HapticFeedback.mediumImpact();
    // Close the popup, then confirm in the middle of the screen
    final overlay = Overlay.of(context, rootOverlay: true);
    Navigator.pop(context);
    showCenterNotice(overlay, title: _bug ? 'Bug report sent' : 'Feature request sent', message: 'Thanks for helping us improve StemUp.');
  }

  @override
  Widget build(BuildContext context) {
    final look = _look(widget.type);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Header(type: widget.type, title: look.title, hint: look.hint),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Label(_bug ? 'What went wrong?' : "What's your idea?"),
              AppTextField(
                controller: _title,
                placeholder: _bug ? 'e.g. My task won’t submit' : 'e.g. A calendar of due dates',
                maxLength: 150,
                textInputAction: TextInputAction.next,
              ),
              const SizedBox(height: 14),
              _Label(_bug ? 'What happened?' : 'What should it do?'),
              AppTextField(
                controller: _main,
                placeholder: _bug ? 'What did you expect, and what happened instead?' : 'Describe how it would work.',
                maxLines: 4,
                maxLength: 3000,
              ),
              const SizedBox(height: 14),
              _Label(_bug ? 'Steps to make it happen' : 'How would it help you?', optional: true),
              AppTextField(
                controller: _extra,
                placeholder: _bug ? '1. Open Tasks\n2. Tap Completed\n3. ...' : "Who it's for and what it would save them.",
                maxLines: 3,
                maxLength: 900,
              ),
              if (_bug) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(color: Palette.fill(context), borderRadius: BorderRadius.circular(12)),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(FontAwesomeIcons.mobileScreen.data, size: 12, color: Palette.tertiary(context)),
                      const SizedBox(width: 8),
                      Expanded(child: Muted('Sent along to help us find it: ${_device(context)}', size: 12)),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 18),
              Row(
                children: [
                  Expanded(
                    child: AppButton(
                      label: 'Cancel',
                      style: AppButtonStyle.cancel,
                      size: AppButtonSize.full,
                      onPressed: () => Navigator.pop(context),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    flex: 2,
                    child: AppButton(
                      label: _bug ? 'Send Bug Report' : 'Send Request',
                      icon: look.icon,
                      style: _bug ? AppButtonStyle.red : AppButtonStyle.blue,
                      size: AppButtonSize.full,
                      loading: _busy,
                      onPressed: _busy ? null : _submit,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Admins: every bug report, or every feature request.
class _Inbox extends StatefulWidget {
  const _Inbox({required this.type});

  final FeedbackType type;

  @override
  State<_Inbox> createState() => _InboxState();
}

class _InboxState extends State<_Inbox> {
  late final Stream<List<Bug>> _stream = Db.bugsStream();

  @override
  Widget build(BuildContext context) => StreamBuilder<List<Bug>>(
    stream: _stream,
    builder: (context, snap) {
      final look = _look(widget.type);
      final items = (snap.data ?? const <Bug>[]).where((b) => b.type == widget.type).toList();
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _Header(
            type: widget.type,
            title: look.adminTitle,
            hint: look.adminHint,
            trailing: Padding(
              padding: const EdgeInsets.only(top: 4, right: 4),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 2),
                decoration: BoxDecoration(color: Palette.fill(context), borderRadius: BorderRadius.circular(99)),
                child: Text(
                  '${items.length}',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Palette.secondary(context)),
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
            child: !snap.hasData
                ? const EmptyState('Loading...')
                : items.isEmpty
                ? EmptyState(widget.type == FeedbackType.bug ? 'No bug reports. Nice!' : 'No feature requests yet.')
                : Column(
                    children: [
                      for (var i = 0; i < items.length; i++)
                        FadeSlideIn(
                          key: ValueKey(items[i].id),
                          delay: stagger(i),
                          offset: 8,
                          child: Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: _ReportCard(b: items[i]),
                          ),
                        ),
                    ],
                  ),
          ),
        ],
      );
    },
  );
}

class _ReportCard extends StatelessWidget {
  const _ReportCard({required this.b});

  final Bug b;

  @override
  Widget build(BuildContext context) {
    final meta = [
      b.userEmail.isEmpty ? 'Unknown' : b.userEmail,
      if (b.createdAt != null) DateFormat('MMM d', 'en_US').format(b.createdAt!),
      if (b.device.isNotEmpty) b.device,
    ].join(' · ');
    return AppCard(
      color: Palette.gray50,
      radius: 14,
      shadow: false,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  b.bugTitle,
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Palette.label(context)),
                ),
              ),
              LinkText('Dismiss', size: 12, bold: true, color: Palette.red500, onPressed: () => Db.dismissBug(b.id)),
            ],
          ),
          const SizedBox(height: 4),
          Text(b.bugDesc, style: TextStyle(fontSize: 14, color: Palette.resolve(context, const Color(0xFF4B5563)))),
          const SizedBox(height: 6),
          Muted(meta, size: 12, color: Palette.gray400),
        ],
      ),
    );
  }
}
