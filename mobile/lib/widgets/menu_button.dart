// components/SectionMenu.tsx: the buttons that open a menu's pages, shared by
// Settings, Admin, Instructor, Manage Role and its Config page.
import 'package:flutter/cupertino.dart';

import '../theme/palette.dart';
import 'buttons.dart';
import 'common.dart';

class MenuButton extends StatelessWidget {
  const MenuButton({
    super.key,
    required this.label,
    required this.hint,
    required this.icon,
    required this.onPressed,
    this.badge = 0,
    this.danger = false,
    this.leading,
  });

  final String label;
  final String hint;
  final IconData icon;
  final VoidCallback onPressed;

  /// How many things are waiting there.
  final int badge;
  final bool danger;

  /// Shown in place of the icon tile.
  final Widget? leading;

  @override
  Widget build(BuildContext context) => Pressable(
    scale: .98,
    onPressed: onPressed,
    child: Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      decoration: BoxDecoration(
        color: Palette.card(context),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: danger ? Palette.red500.withValues(alpha: .35) : Palette.separator(context)),
      ),
      child: Row(
        children: [
          leading ??
              Container(
                width: 40,
                height: 40,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: danger ? Palette.red500.withValues(alpha: .12) : Palette.resolve(context, Palette.blue50),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, size: 16, color: danger ? Palette.red500 : Palette.resolve(context, Palette.navActive)),
              ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: TextStyle(fontWeight: FontWeight.w600, color: danger ? Palette.red500 : Palette.label(context)),
                ),
                const SizedBox(height: 2),
                Text(
                  hint,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 13, color: Palette.secondary(context)),
                ),
              ],
            ),
          ),
          if (badge > 0) ...[const SizedBox(width: 8), CountBadge(badge, color: Palette.blue500)],
          const SizedBox(width: 8),
          Icon(CupertinoIcons.chevron_right, size: 16, color: Palette.tertiary(context)),
        ],
      ),
    ),
  );
}
