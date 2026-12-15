<script lang="ts">
  import QuestIcon from './QuestIcon.svelte';
  import QuestText from './QuestText.svelte';
  import type { Quest } from './types';
  import type { QuestRepository } from './repository';
  import type { RecipeView } from '../types';
  import { questProgress } from './progress.svelte';
  import { questbook } from './state.svelte';

  let { quest, repository, openQuest, navigate }: {
    quest: Quest;
    repository: QuestRepository;
    openQuest: (id: string) => void;
    navigate: (id: string, view: RecipeView) => void;
  } = $props();

  const prerequisites = $derived(
    quest.requirements
      .map((requirement) => ({ ...requirement, quest: repository.quests.get(requirement.id) }))
      .filter((entry) => entry.quest),
  );
  const missingPrerequisites = $derived(
    prerequisites.filter((entry) => !questProgress.isCompleted(entry.id)),
  );
  const unlockedByThisQuest = $derived(
    repository.pack.quests.filter((candidate) =>
      candidate.requirements.some((requirement) => requirement.id === quest.id),
    ),
  );
  const recommended = $derived.by(() => {
    const prerequisitePool = missingPrerequisites
      .map((entry) => entry.quest)
      .filter((entry): entry is Quest => Boolean(entry));
    const chapter = repository.chapters.get(questbook.chapterId);
    const chapterIds = new Set(chapter?.quests.map((placement) => placement.id) ?? []);
    const available = repository.pack.quests.filter(
      (candidate) =>
        candidate.id !== quest.id &&
        chapterIds.has(candidate.id) &&
        !questProgress.isCompleted(candidate.id) &&
        candidate.requirements.every((requirement) => questProgress.isCompleted(requirement.id)),
    );
    const fallback = available.length > 0 ? available : repository.pack.quests.filter(
      (candidate) =>
        candidate.id !== quest.id &&
        !questProgress.isCompleted(candidate.id) &&
        candidate.requirements.every((requirement) => questProgress.isCompleted(requirement.id)),
    );
    const pool = prerequisitePool.length > 0 ? prerequisitePool : fallback;
    return pool
      .map((candidate) => ({
        quest: candidate,
        unlocks: repository.pack.quests.filter((other) =>
          other.requirements.some((requirement) => requirement.id === candidate.id),
        ).length,
        isPrerequisite: prerequisitePool.length > 0,
      }))
      .sort((a, b) => b.unlocks - a.unlocks)[0];
  });
  const taskItemSections = $derived(
    quest.tasks
      .map((section) => ({ title: section.title, itemLogic: section.itemLogic, items: section.items }))
      .filter((section) => section.items.length > 0),
  );
</script>

<section class="quest-advisor" aria-label="GTNH assistant tips">
  <header>
    <span class="assistant-mark" aria-hidden="true">💜</span>
    <div>
      <h2>Советы помощника</h2>
      <p>Подсказки построены по зависимостям и заданиям оригинальной книги квестов.</p>
    </div>
  </header>

  {#if missingPrerequisites.length}
    <div class="advisor-block">
      <h3>Сначала выполни</h3>
      <p>У этого квеста ещё не закрыты обязательные зависимости:</p>
      <ul class="quest-links">
        {#each missingPrerequisites as entry (entry.id)}
          <li>
            <span class="status-dot" aria-hidden="true"></span>
            <button class="quest-link" onclick={() => openQuest(entry.id)}>
              <QuestText text={entry.quest!.name} />
            </button>
            <small>{entry.type === 'hidden' ? 'Скрытая связь' : entry.type === 'implicit' ? 'Неявная связь' : 'Требование'}</small>
          </li>
        {/each}
      </ul>
    </div>
  {:else}
    <div class="advisor-block ready">
      <h3>Предпосылки выполнены</h3>
      <p>По данным книги квест уже доступен. Можно переходить к его заданиям.</p>
    </div>
  {/if}

  {#if taskItemSections.length}
    <div class="advisor-block">
      <h3>Что подготовить по заданию</h3>
      <p>Это предметы, которые указаны в самих целях книги. Нажми на предмет, чтобы открыть его рецепты и посмотреть, из чего его изготовить. Если варианты разделены через OR, достаточно подходящего варианта.</p>
      {#each taskItemSections as section, index (quest.id + ':items:' + index)}
        <div class="task-item-group">
          <strong>{section.title}</strong>
          {#if section.itemLogic === 'OR'}<small>Один из вариантов</small>{/if}
          <div class="task-items">
            {#each section.items as item, itemIndex (quest.id + ':' + index + ':' + item.goodsId + ':' + itemIndex)}
              <button
                class="task-item"
                disabled={!repository.items.has(item.goodsId)}
                title="Открыть рецепты предмета"
                onclick={() => navigate(repository.destination(item.goodsId), 'recipes')}
              >
                <QuestIcon entry={repository.items.get(item.goodsId)} entries={repository.items} size={28} />
                <span>{repository.items.get(item.goodsId)?.name ?? item.name ?? item.label ?? item.goodsId}</span>
                {#if item.amount && item.amount > 1}<small>×{item.amount}</small>{:else if item.minAmount || item.maxAmount}<small>×{item.minAmount ?? '?'}–{item.maxAmount ?? '?'}</small>{/if}
              </button>
            {/each}
          </div>
        </div>
      {/each}
    </div>
  {/if}

  {#if recommended}
    <div class="advisor-block recommendation">
      <h3>Полезный следующий шаг</h3>
      <p>{recommended.isPrerequisite ? 'Сначала закрой эту недостающую зависимость: она напрямую открывает больше других квестов.' : 'Из доступных квестов помощник выбирает тот, который напрямую открывает больше других квестов.'}</p>
      <div class="recommended-quest">
        <QuestIcon entry={repository.items.get(recommended.quest.icon.goodsId)} entries={repository.items} size={36} />
        <div>
          <button class="quest-link" onclick={() => openQuest(recommended.quest.id)}>
            <QuestText text={recommended.quest.name} />
          </button>
          <small>Прямых зависимых квестов: {recommended.unlocks}</small>
        </div>
      </div>
    </div>
  {/if}

  {#if unlockedByThisQuest.length}
    <div class="advisor-block">
      <h3>Что откроет этот квест</h3>
      <p>Квесты, у которых он указан в зависимостях:</p>
      <div class="unlocked-list">
        {#each unlockedByThisQuest.slice(0, 8) as next (next.id)}
          <button class="quest-link" onclick={() => openQuest(next.id)}>
            <QuestText text={next.name} />
          </button>
        {/each}
        {#if unlockedByThisQuest.length > 8}<small>И ещё {unlockedByThisQuest.length - 8} квестов.</small>{/if}
      </div>
    </div>
  {/if}
</section>

<style>
  .quest-advisor {
    margin: 0 24px 22px;
    padding: 16px;
    border: 1px solid #55466d;
    background: linear-gradient(145deg, #211d2b, #17181d 72%);
    color: #d7d4df;
  }
  header { display: flex; align-items: center; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid #40364e; }
  .assistant-mark { font-size: 24px; }
  h2, h3, p { margin: 0; }
  h2 { color: #e4d8ff; font: 18px Minecraft; }
  header p, .advisor-block p { margin-top: 5px; color: #9d9aa8; font-size: 12px; line-height: 1.45; }
  .advisor-block { padding: 13px 0; border-bottom: 1px solid #37313f; }
  .advisor-block:last-child { border-bottom: 0; padding-bottom: 0; }
  h3 { color: #cbb6f2; font: 14px Minecraft; }
  .ready h3 { color: #a7c89a; }
  ul { list-style: none; padding: 0; margin: 9px 0 0; }
  .quest-links li { display: flex; align-items: center; gap: 8px; margin-top: 7px; }
  .status-dot { width: 7px; height: 7px; flex: none; border-radius: 50%; background: #d6a35f; }
  .quest-link { padding: 0; border: 0; background: none; color: #e2d6f7; text-align: left; text-decoration: underline; text-decoration-color: #78658e; text-underline-offset: 3px; cursor: pointer; font: inherit; }
  .quest-links small, .task-item-group > small, .recommended-quest small, .unlocked-list small { color: #92909b; font-size: 11px; }
  .task-item-group { margin-top: 10px; }
  .task-item-group > strong { display: block; font-size: 12px; color: #c7c2d0; }
  .task-item-group > small { display: block; margin-top: 3px; }
  .task-items { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 7px; }
  .task-item { display: flex; align-items: center; gap: 6px; max-width: 240px; padding: 5px 7px; border: 1px solid #403b49; background: #111216; color: #d7d4df; font: inherit; font-size: 12px; text-align: left; cursor: pointer; }
  .task-item:disabled { opacity: 0.55; cursor: default; }
  .task-item span { overflow-wrap: anywhere; }
  .task-item small { color: #a9a0b7; white-space: nowrap; }
  .recommended-quest { display: flex; align-items: center; gap: 10px; margin-top: 9px; }
  .recommended-quest > div { display: grid; gap: 4px; }
  .unlocked-list { display: flex; flex-wrap: wrap; gap: 8px 14px; margin-top: 8px; }
  @media (max-width: 800px) { .quest-advisor { margin: 0 12px 16px; padding: 12px; } }
</style>
