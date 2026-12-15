<script lang="ts">
  import QuestText from './QuestText.svelte';
  import QuestIcon from './QuestIcon.svelte';
  import { questHighlight } from './theme';
  import { questProgress } from './progress.svelte';
  import type { Quest } from './types';
  import type { QuestPreviewRepository } from './linksTypes';
  let {
    quest,
    repository,
    hint = false,
  }: { quest: Quest; repository: QuestPreviewRepository; hint?: boolean } = $props();

  const requirements = $derived(
    quest.requirements
      .map((requirement) => ({ ...requirement, quest: repository.quests.get(requirement.id) }))
      .filter((entry): entry is typeof entry & { quest: Quest } => Boolean(entry.quest)),
  );
  const missing = $derived(requirements.filter((entry) => !questProgress.isCompleted(entry.id)));
  const preparation = $derived(
    quest.tasks.flatMap((section) =>
      section.items.map((item) => ({
        item,
        sectionTitle: section.title,
        isChoice: section.itemLogic === 'OR',
      })),
    ).slice(0, 5),
  );
  const recommended = $derived.by(() =>
    missing
      .map((entry) => ({
        quest: entry.quest,
        unlocks: [...repository.quests.values()].filter((candidate) =>
          candidate.requirements.some((requirement) => requirement.id === entry.id),
        ).length,
      }))
      .sort((a, b) => b.unlocks - a.unlocks)[0],
  );
  const completed = $derived(questProgress.isCompleted(quest.id));
</script>

<div class="minecraft-tooltip quest-tooltip" role="tooltip">
  <div class="tooltip-header"><QuestText text={quest.name} /></div>
  {#if completed}<p class="completed">✓ Уже пройден</p>{/if}
  {#if quest.secret}<p class="secret">Скрытый квест</p>{/if}
  <p class="task-count">{quest.tasks.length} {quest.tasks.length === 1 ? 'задание' : 'заданий'}</p>

  {#if requirements.length}
    <section>
      <h3>Что нужно выполнить</h3>
      <ul>
        {#each requirements as requirement (requirement.id)}
          <li class:done={questProgress.isCompleted(requirement.id)}>
            <span>{questProgress.isCompleted(requirement.id) ? '✓' : '○'}</span>
            <QuestText text={requirement.quest.name} />
            {#if requirement.type !== 'normal'}<small>{requirement.type === 'implicit' ? 'Неявная связь' : 'Скрытая связь'}</small>{/if}
          </li>
        {/each}
      </ul>
    </section>
  {:else}
    <p class="none">Предварительных квестов нет</p>
  {/if}

  {#if preparation.length}
    <section>
      <h3>Что подготовить</h3>
      {#each preparation as entry, index (quest.id + ':tip:' + index)}
        <div class="prepare-item">
          <QuestIcon
            entry={repository.items.get(entry.item.goodsId)}
            entries={repository.items}
            size={22}
          />
          <span>{repository.items.get(entry.item.goodsId)?.name ?? entry.item.name ?? entry.item.label ?? entry.item.goodsId}</span>
          {#if entry.item.amount && entry.item.amount > 1}<small>×{entry.item.amount}</small>{:else if entry.item.minAmount || entry.item.maxAmount}<small>×{entry.item.minAmount ?? '?'}–{entry.item.maxAmount ?? '?'}</small>{/if}
          {#if entry.isChoice}<small>вариант</small>{/if}
        </div>
      {/each}
      {#if quest.tasks.reduce((count, section) => count + section.items.length, 0) > preparation.length}
        <p class="more">И другие предметы — открой квест для полного списка.</p>
      {/if}
    </section>
  {/if}

  {#if recommended}
    <section class="next-step">
      <h3>Полезно сделать сначала</h3>
      <QuestText text={recommended.quest.name} />
      <small>Эта недостающая зависимость напрямую открывает ещё {recommended.unlocks} квестов.</small>
    </section>
  {/if}
  {#if hint}<div class="tooltip-action">Нажми ещё раз, чтобы открыть квест</div>{/if}
</div>

<style>
  .quest-tooltip {
    max-width: 330px;
    min-width: 230px;
  }
  .quest-tooltip p { margin: 6px 0 0; }
  section {
    margin-top: 9px;
    padding-top: 8px;
    border-top: 1px solid #49434f;
  }
  h3 {
    margin: 0 0 5px;
    color: #d7c2fa;
    font: 12px Minecraft, sans-serif;
  }
  ul {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
    color: #c9c5d0;
  }
  li {
    display: flex;
    align-items: baseline;
    gap: 5px;
    font-size: 11px;
  }
  li > span { color: #d6a35f; }
  li.done { color: #92bd82; }
  li.done > span { color: #92bd82; }
  .prepare-item {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 5px;
    color: #d1ced8;
    font-size: 11px;
  }
  .prepare-item span { min-width: 0; overflow-wrap: anywhere; }
  .prepare-item small, small {
    color: #96919e;
    font-size: 10px;
    text-shadow: none;
  }
  .task-count, .none { color: #999; }
  .secret { color: #c8b47b; }
  .completed { color: #a9d194; }
  .next-step { color: #e2d6f7; }
  .next-step > small { display: block; margin-top: 4px; }
  .more { color: #92909b; font-size: 10px; }
  /* GuiQuest uses PresetColor.TEXT_HIGHLIGHT for task operators. */
</style>
