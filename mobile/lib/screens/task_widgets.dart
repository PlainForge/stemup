// RolePage's Tasks tab + TaskDoneButton.tsx, and the search / month / sort
// filter bar shared with the admin task list.
import 'package:flutter/cupertino.dart';
import 'package:flutter/services.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../models/models.dart';
import '../services/db.dart';
import '../state/app_state.dart';
import '../theme/palette.dart';
import '../widgets/buttons.dart';
import '../widgets/common.dart';
import '../widgets/dialogs.dart';
import '../widgets/select_field.dart';

enum TaskSort { newest, oldest, az, za }

/// All, or one of the three statuses
enum TaskStatusFilter { all, todo, inProgress, completed }

/// Filter state lives in the parent so it survives switching tabs.
class TaskFilters {
  final search = TextEditingController();

  /// (year, month) or null for all months.
  (int, int)? month;
  TaskSort sort = TaskSort.newest;
  TaskStatusFilter status = TaskStatusFilter.all;

  String get query => search.text.trim().toLowerCase();

  bool matchesMonth(DateTime? d) => month == null || (d != null && d.year == month!.$1 && d.month == month!.$2);

  List<T> sorted<T>(Iterable<T> items, String Function(T) title, DateTime? Function(T) date) {
    final list = items.toList();
    list.sort(
      (a, b) => switch (sort) {
        TaskSort.az => title(a).toLowerCase().compareTo(title(b).toLowerCase()),
        TaskSort.za => title(b).toLowerCase().compareTo(title(a).toLowerCase()),
        TaskSort.oldest => (date(a) ?? DateTime(0)).compareTo(date(b) ?? DateTime(0)),
        TaskSort.newest => (date(b) ?? DateTime(0)).compareTo(date(a) ?? DateTime(0)),
      },
    );
    return list;
  }
}

final _monthLabel = DateFormat('MMMM y', 'en_US');
final dayLabel = DateFormat('MMM d, y', 'en_US');
final dateTimeLabel = DateFormat('MMM d, y, h:mm a', 'en_US');

List<((int, int)?, String)> monthOptions() {
  final now = DateTime.now();
  return [
    (null, 'All months'),
    for (var i = 0; i < 13; i++)
      (
        (DateTime(now.year, now.month - i).year, DateTime(now.year, now.month - i).month),
        _monthLabel.format(DateTime(now.year, now.month - i)),
      ),
  ];
}

class TaskFilterBar extends StatelessWidget {
  const TaskFilterBar({super.key, required this.filters, required this.onChanged, required this.searchHint, this.extra});

  final TaskFilters filters;
  final VoidCallback onChanged;
  final String searchHint;

  /// Status chip row (member and admin views differ).
  final Widget? extra;

  @override
  Widget build(BuildContext context) {
    final months = monthOptions();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AppTextField(controller: filters.search, placeholder: searchHint, onChanged: (_) => onChanged()),
        const SizedBox(height: 8),
        // Month and sort side by side, like the web filter bar
        Row(
          children: [
            Expanded(
              child: SelectField<(int, int)?>(
                title: 'Month',
                value: filters.month,
                options: [
                  for (final (i, m) in months.indexed)
                    (value: m.$1, label: m.$2, icon: i == 0 ? FontAwesomeIcons.calendarDays.data : FontAwesomeIcons.calendar.data),
                ],
                onChanged: (m) {
                  filters.month = m;
                  onChanged();
                },
              ),
            ),
            const SizedBox(width: 8),
            SizedBox(
              width: 150,
              child: SelectField<TaskSort>(
                title: 'Sort',
                value: filters.sort,
                options: [
                  (value: TaskSort.newest, label: 'Newest first', icon: FontAwesomeIcons.arrowDownWideShort.data),
                  (value: TaskSort.oldest, label: 'Oldest first', icon: FontAwesomeIcons.arrowUpWideShort.data),
                  (value: TaskSort.az, label: 'Title A–Z', icon: FontAwesomeIcons.arrowDownAZ.data),
                  (value: TaskSort.za, label: 'Title Z–A', icon: FontAwesomeIcons.arrowDownZA.data),
                ],
                onChanged: (s) {
                  filters.sort = s;
                  onChanged();
                },
              ),
            ),
          ],
        ),
        if (extra != null) ...[const SizedBox(height: 8), extra!],
      ],
    );
  }
}

class MemberTasks extends StatelessWidget {
  const MemberTasks({
    super.key,
    required this.tasks,
    required this.loading,
    required this.submittedIds,
    required this.filters,
    required this.onFiltersChanged,
  });

  final List<Task> tasks;
  final bool loading;
  final Set<String> submittedIds;
  final TaskFilters filters;
  final VoidCallback onFiltersChanged;

  @override
  Widget build(BuildContext context) {
    final q = filters.query;
    final visible = filters.sorted(
      tasks.where((t) {
        final stage = t.stage(submitted: submittedIds.contains(t.id));
        if (filters.status != TaskStatusFilter.all && filters.status.name != stage.name) return false;
        if (!filters.matchesMonth(t.createdOn)) return false;
        return q.isEmpty || t.title.toLowerCase().contains(q) || t.description.toLowerCase().contains(q);
      }),
      (t) => t.title,
      (t) => t.createdOn,
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Heading('Your Tasks'),
        const SizedBox(height: 12),
        TaskFilterBar(
          filters: filters,
          onChanged: onFiltersChanged,
          searchHint: 'Search tasks...',
          extra: ChipGroup<TaskStatusFilter>(
            options: const [
              (TaskStatusFilter.all, 'All'),
              (TaskStatusFilter.todo, 'To Do'),
              (TaskStatusFilter.inProgress, 'In Progress'),
              (TaskStatusFilter.completed, 'Completed'),
            ],
            selected: filters.status,
            onChanged: (s) {
              filters.status = s;
              onFiltersChanged();
            },
          ),
        ),
        const SizedBox(height: 12),
        if (loading)
          const Muted('Loading tasks...', color: Palette.gray400)
        else if (visible.isEmpty)
          const EmptyState('No tasks assigned to you yet.')
        else
          for (var i = 0; i < visible.length; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: FadeSlideIn(
                key: ValueKey(visible[i].id),
                delay: stagger(i),
                offset: 10,
                child: MemberTaskCard(task: visible[i], submitted: submittedIds.contains(visible[i].id)),
              ),
            ),
      ],
    );
  }
}

/// `p-4 rounded-2xl border-2 bg-white` task card.
class TaskCardFrame extends StatelessWidget {
  const TaskCardFrame({super.key, required this.borderColor, required this.children});

  final Color? borderColor;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: Palette.card(context),
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: borderColor ?? Palette.separator(context), width: 2),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (var i = 0; i < children.length; i++) ...[if (i > 0) const SizedBox(height: 12), children[i]],
      ],
    ),
  );
}

/// Title + "NEW" + points badge row shared by the member and admin cards.
class TaskTitleRow extends StatelessWidget {
  const TaskTitleRow({super.key, required this.title, required this.points, this.isNew = false, this.truncate = true});

  final String title;
  final int points;
  final bool isNew;
  final bool truncate;

  @override
  Widget build(BuildContext context) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Expanded(
        child: Row(
          children: [
            Flexible(
              child: Text(
                title,
                maxLines: truncate ? 1 : null,
                overflow: truncate ? TextOverflow.ellipsis : null,
                style: TextStyle(fontWeight: FontWeight.w600, height: 1.2, color: Palette.label(context)),
              ),
            ),
            if (isNew) ...[
              const SizedBox(width: 6),
              const Text(
                'NEW',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Palette.red500),
              ),
            ],
          ],
        ),
      ),
      const SizedBox(width: 8),
      Tag('$points pts', color: Palette.blue700),
    ],
  );
}

/// Opens a task's thread (chat_screens.dart): along the bottom of a task card, when
/// its role has task questions on, for the person doing it and whoever gave it.
class TaskThreadButton extends StatelessWidget {
  const TaskThreadButton({super.key, required this.task});

  final Task task;

  static bool shows(AppState app, Task t) => (app.roleById(t.roleId)?.taskThreadsEnabled ?? false) && app.inTaskThread(t);

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final isDoer = task.assignedTo == app.user?.uid;
    final unread = app.threadUnread(task);
    final first = task.assignedName.split(' ').first;
    return Pressable(
      scale: .98,
      onPressed: () => context.push('/thread/${task.id}'),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(color: Palette.fill(context), borderRadius: BorderRadius.circular(12)),
        child: Row(
          children: [
            Icon(FontAwesomeIcons.comments.data, size: 14, color: Palette.blue500),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                isDoer || first.isEmpty ? 'Questions' : 'Questions from $first',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Palette.label(context)),
              ),
            ),
            if (unread)
              const Tag('NEW', color: Palette.red500)
            else if (task.messageCount > 0)
              Text(
                '${task.messageCount}',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Palette.tertiary(context)),
              ),
            const SizedBox(width: 6),
            Icon(CupertinoIcons.chevron_right, size: 14, color: Palette.tertiary(context)),
          ],
        ),
      ),
    );
  }
}

class MemberTaskCard extends StatefulWidget {
  const MemberTaskCard({super.key, required this.task, required this.submitted, this.header});

  final Task task;
  final bool submitted;

  /// Shown above the title (the Tasks tab puts the task's role here).
  final Widget? header;

  @override
  State<MemberTaskCard> createState() => _MemberTaskCardState();
}

class _MemberTaskCardState extends State<MemberTaskCard> {
  /// The status being saved (shows a spinner on it)
  TaskStage? _busy;

  Future<void> _pick(TaskStage next) async {
    final t = widget.task;
    if (_busy != null) return;
    if (next == TaskStage.completed) {
      final ok = await confirmDialog(
        context,
        title: 'Mark as completed?',
        message: '"${t.title}" goes to your instructor to approve. Once they do, you get its ${t.points} point${t.points == 1 ? '' : 's'}.',
        confirmLabel: 'Completed',
      );
      if (!ok || !mounted) return;
    }
    HapticFeedback.selectionClick();
    setState(() => _busy = next);
    try {
      if (next == TaskStage.completed) {
        await Db.submitTask(t);
        HapticFeedback.mediumImpact();
      } else {
        await Db.setTaskStatus(t.id, next == TaskStage.inProgress ? TaskStatus.inProgress : null);
      }
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Widget _small(String text, Color color, {bool bold = true}) => Text(
    text,
    style: TextStyle(fontSize: 12, fontWeight: bold ? FontWeight.w600 : FontWeight.w500, color: color),
  );

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final t = widget.task;
    final overdue = t.isOverdue;
    final daysLeft = t.daysUntilDeletion;
    final isNew = !t.complete && !widget.submitted && !app.seenTaskIds.contains(t.id);
    final stage = t.stage(submitted: widget.submitted);

    return GestureDetector(
      // The web marks a task seen on hover; on a phone, touching the card does it
      onTap: () => app.markTaskSeen(t.id),
      child: TaskCardFrame(
        borderColor: t.complete ? const Color(0xFF4ADE80) : (overdue ? const Color(0xFFFCA5A5) : null),
        children: [
          ?widget.header,
          TaskTitleRow(title: t.title, points: t.points, isNew: isNew),
          Muted(t.description.isEmpty ? 'No description' : t.description),
          if (overdue)
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _small(
                  'Overdue${daysLeft == null ? '' : ' · ${daysLeft > 0 ? 'Expires in $daysLeft day${daysLeft == 1 ? '' : 's'}' : 'Expiring soon'}'}',
                  Palette.red500,
                ),
                if (!t.extensionRequested && !t.extensionDeclined)
                  LinkText('Request Extension', size: 12, bold: true, color: Palette.blue500, onPressed: () => Db.requestExtension(t.id)),
                if (t.extensionRequested) _small('Requested Extension', const Color(0xFFCA8A04), bold: false),
                if (t.extensionDeclined) _small('Extension Declined', Palette.tertiary(context), bold: false),
                if (t.declineCount > 0)
                  _small(
                    'Declined ${t.declineCount} time${t.declineCount == 1 ? '' : 's'}${t.declineCount == 3 ? ' · Task closed' : ''}',
                    Palette.red400,
                    bold: false,
                  ),
              ],
            ),
          if (t.dueDate != null && !t.complete && !overdue) Muted('Due: ${dayLabel.format(t.dueDate!)}', size: 12, color: Palette.gray400),
          // To Do / In Progress / Completed. Completed hands it in, so it locks after;
          // overdue tasks lock until an extension is given.
          TaskStageControl(
            stage: stage,
            busy: _busy,
            locked: stage == TaskStage.completed || (overdue && !widget.submitted),
            onPick: _pick,
          ),
          if (stage == TaskStage.completed)
            Center(child: _small(t.complete ? 'Approved' : 'Waiting for approval', t.complete ? Palette.green600 : Palette.amber700)),
          if (TaskThreadButton.shows(app, t)) TaskThreadButton(task: t),
        ],
      ),
    );
  }
}

/// To Do / In Progress / Completed as one segmented control, with a pill that
/// slides to the picked status (TaskStatusControl.tsx on the web).
class TaskStageControl extends StatelessWidget {
  const TaskStageControl({super.key, required this.stage, required this.onPick, this.busy, this.locked = false});

  final TaskStage stage;
  final TaskStage? busy;
  final bool locked;
  final ValueChanged<TaskStage> onPick;

  static const _icons = {
    TaskStage.todo: FontAwesomeIcons.circle,
    TaskStage.inProgress: FontAwesomeIcons.personRunning,
    TaskStage.completed: FontAwesomeIcons.circleCheck,
  };

  Color _fill(BuildContext context) => switch (stage) {
    TaskStage.todo => Palette.card(context),
    TaskStage.inProgress => Palette.blue600,
    TaskStage.completed => Palette.green600,
  };

  @override
  Widget build(BuildContext context) {
    const stages = TaskStage.values;
    final i = stages.indexOf(stage);
    return Opacity(
      opacity: locked && stage != TaskStage.completed ? .6 : 1,
      child: Container(
        height: 40,
        padding: const EdgeInsets.all(3),
        decoration: BoxDecoration(color: Palette.resolve(context, Palette.gray100), borderRadius: BorderRadius.circular(12)),
        child: Stack(
          children: [
            // The pill: slides and recolors together
            AnimatedAlign(
              alignment: Alignment(-1 + i.toDouble(), 0),
              duration: const Duration(milliseconds: 320),
              curve: Curves.easeOutCubic,
              child: FractionallySizedBox(
                widthFactor: 1 / stages.length,
                heightFactor: 1,
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 320),
                  curve: Curves.easeOutCubic,
                  decoration: BoxDecoration(
                    color: _fill(context),
                    borderRadius: BorderRadius.circular(9),
                    boxShadow: [BoxShadow(color: const Color(0x1F000000), blurRadius: 6, offset: const Offset(0, 2))],
                  ),
                ),
              ),
            ),
            Row(
              children: [
                for (final s in stages)
                  Expanded(
                    child: GestureDetector(
                      behavior: HitTestBehavior.opaque,
                      onTap: locked || busy != null || s == stage ? null : () => onPick(s),
                      child: Center(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 4),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              if (busy == s)
                                const CupertinoActivityIndicator(radius: 6)
                              else
                                Icon(_icons[s]!.data, size: 11, color: _labelColor(context, s)),
                              const SizedBox(width: 5),
                              Flexible(
                                child: AnimatedDefaultTextStyle(
                                  duration: const Duration(milliseconds: 220),
                                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: _labelColor(context, s)),
                                  child: Text(s.label, maxLines: 1, overflow: TextOverflow.ellipsis),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Color _labelColor(BuildContext context, TaskStage s) {
    if (s != stage) return Palette.secondary(context);
    return s == TaskStage.todo ? Palette.label(context) : const Color(0xFFFFFFFF);
  }
}
