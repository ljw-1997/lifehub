<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Pencil, Plus, RefreshCw, Tags, Trash2, Wallet } from 'lucide-vue-next'
import { useBusinessContext } from '@/composables/useBusinessContext'
import {
  deleteFinanceEntry,
  listFinanceAccounts,
  listFinanceCategoryEntries,
  listFinanceEntries,
  saveFinanceAccount,
  saveFinanceCategory,
  saveFinanceEntry,
  type EntryType,
} from '@/services/business/business.service'
import type { LocalAccount, LocalFinanceCategory, LocalTransaction } from '@/types/database'
import { formatMinorAmount, formatMinorPlain, parseMoneyToMinor } from '@/utils/money'

const { userId, cloudEnabled, mode } = useBusinessContext()
const transactions = ref<LocalTransaction[]>([])
const accounts = ref<LocalAccount[]>([])
const incomeCategories = ref<LocalFinanceCategory[]>([])
const expenseCategories = ref<LocalFinanceCategory[]>([])
const loading = ref(false)
const saving = ref(false)
const transactionPage = ref(1)
const month = ref(currentMonth())
const selectedCurrency = ref('CNY')
const dialogVisible = ref(false)
const accountDialogVisible = ref(false)
const editingId = ref<string | undefined>()
const accountSaving = ref(false)
const accountForm = reactive({ name: '', currency: 'CNY' })
const form = reactive({
  type: 'expense' as EntryType,
  amount: '',
  currency: 'CNY',
  occurredAt: todayLocal(),
  categoryId: '',
  accountId: '',
  note: '',
})

const monthRange = computed(() => {
  const [yearText, monthText] = month.value.split('-')
  const year = Number(yearText)
  const monthNumber = Number(monthText)
  if (!Number.isInteger(year) || !Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12) {
    return { from: currentMonth() + '-01', to: todayLocal() }
  }
  const lastDay = new Date(year, monthNumber, 0).getDate()
  return {
    from: `${yearText}-${monthText}-01`,
    to: `${yearText}-${monthText}-${String(lastDay).padStart(2, '0')}`,
  }
})

const currencies = computed(() => [...new Set(['CNY', ...accounts.value.map((item) => item.currency), ...transactions.value.map((item) => item.currency)])].sort())
const visibleTransactions = computed(() => transactions.value.filter((item) => item.currency === selectedCurrency.value))
const pagedTransactions = computed(() => {
  const start = (transactionPage.value - 1) * 50
  return visibleTransactions.value.slice(start, start + 50)
})
const selectableAccounts = computed(() => accounts.value.filter((item) => item.currency === form.currency))
const incomeTotal = computed(() => sumByType(visibleTransactions.value, 'income'))
const expenseTotal = computed(() => sumByType(visibleTransactions.value, 'expense'))
const netTotal = computed(() => incomeTotal.value - expenseTotal.value)
const currentCategories = computed(() => form.type === 'income' ? incomeCategories.value : expenseCategories.value)
const categoryName = computed(() => new Map([...incomeCategories.value, ...expenseCategories.value].map((item) => [item.id, item.name])))
const accountName = computed(() => new Map(accounts.value.map((item) => [item.id, item.name])))

watch(month, () => { transactionPage.value = 1; void refreshTransactions() })
watch(selectedCurrency, () => { transactionPage.value = 1 })

onMounted(() => { void refreshAll() })

async function refreshAll(): Promise<void> {
  loading.value = true
  try {
    const [accountRows, incomeRows, expenseRows] = await Promise.all([
      listFinanceAccounts(userId.value, mode.value),
      listFinanceCategoryEntries(userId.value, mode.value, 'income'),
      listFinanceCategoryEntries(userId.value, mode.value, 'expense'),
    ])
    accounts.value = accountRows
    incomeCategories.value = incomeRows
    expenseCategories.value = expenseRows
    if (!currencies.value.includes(selectedCurrency.value)) selectedCurrency.value = currencies.value[0] ?? 'CNY'
    await refreshTransactions(false)
  } catch (error) {
    ElMessage.error(errorMessage(error, '读取财务数据失败。'))
  } finally {
    loading.value = false
  }
}

async function refreshTransactions(showMessage = true): Promise<void> {
  loading.value = true
  try {
    transactions.value = await listFinanceEntries(userId.value, mode.value, monthRange.value.from, monthRange.value.to)
    if (!currencies.value.includes(selectedCurrency.value)) selectedCurrency.value = currencies.value[0] ?? 'CNY'
    if (showMessage) ElMessage.success('账单已刷新。')
  } catch (error) {
    ElMessage.error(errorMessage(error, '读取账单失败。'))
  } finally {
    loading.value = false
  }
}

function resetTransactionForm(): void {
  editingId.value = undefined
  form.type = 'expense'
  form.amount = ''
  form.currency = selectedCurrency.value
  form.occurredAt = dateForSelectedMonth()
  form.categoryId = ''
  form.accountId = ''
  form.note = ''
}

function createTransaction(): void {
  resetTransactionForm()
  dialogVisible.value = true
}

function editTransaction(item: LocalTransaction): void {
  editingId.value = item.id
  form.type = item.type
  form.amount = formatMinorPlain(item.amountMinor)
  form.currency = item.currency
  form.occurredAt = item.occurredAt
  form.categoryId = item.categoryId ?? ''
  form.accountId = item.accountId ?? ''
  form.note = item.note ?? ''
  dialogVisible.value = true
}

function changeTransactionType(value: EntryType): void {
  form.type = value
  form.categoryId = ''
}

function changeAccount(value: string): void {
  const account = accounts.value.find((item) => item.id === value)
  if (account) {
    form.currency = account.currency
    selectedCurrency.value = account.currency
  }
}

async function submitTransaction(): Promise<void> {
  let amountMinor: number
  try { amountMinor = parseMoneyToMinor(form.amount) } catch (error) {
    ElMessage.warning(errorMessage(error, '请输入有效金额。'))
    return
  }
  saving.value = true
  try {
    const saved = await saveFinanceEntry(userId.value, {
      id: editingId.value,
      type: form.type,
      amountMinor,
      currency: form.currency,
      occurredAt: form.occurredAt,
      categoryId: form.categoryId || null,
      accountId: form.accountId || null,
      note: form.note,
    }, mode.value)
    const index = transactions.value.findIndex((item) => item.id === saved.id)
    if (index >= 0) transactions.value.splice(index, 1, saved)
    else if (saved.occurredAt >= monthRange.value.from && saved.occurredAt <= monthRange.value.to) transactions.value.unshift(saved)
    transactions.value = transactions.value.filter((item) => item.occurredAt >= monthRange.value.from && item.occurredAt <= monthRange.value.to)
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt))
    selectedCurrency.value = saved.currency
    transactionPage.value = 1
    dialogVisible.value = false
    ElMessage.success(cloudEnabled.value ? '账单已保存到云端。' : '账单已保存在当前设备。')
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存账单失败。'))
  } finally {
    saving.value = false
  }
}

async function removeTransaction(item: LocalTransaction): Promise<void> {
  try {
    await ElMessageBox.confirm('确定删除这笔账单吗？', '删除账单', {
      type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消',
    })
    await deleteFinanceEntry(userId.value, item.id, mode.value)
    transactions.value = transactions.value.filter((row) => row.id !== item.id)
    transactionPage.value = Math.min(transactionPage.value, Math.max(1, Math.ceil(visibleTransactions.value.length / 50)))
    ElMessage.success('账单已删除。')
  } catch (error) {
    if (!isCancel(error)) ElMessage.error(errorMessage(error, '删除账单失败。'))
  }
}

async function openAccountDialog(): Promise<void> {
  accountForm.name = ''
  accountForm.currency = selectedCurrency.value
  accountDialogVisible.value = true
}

async function submitAccount(): Promise<void> {
  if (!accountForm.name.trim()) {
    ElMessage.warning('请填写账户名称。')
    return
  }
  accountSaving.value = true
  try {
    const saved = await saveFinanceAccount(userId.value, {
      name: accountForm.name,
      currency: accountForm.currency,
      openingBalanceMinor: 0,
    }, mode.value)
    accounts.value.push(saved)
    accountDialogVisible.value = false
    ElMessage.success('资金账户已创建。')
  } catch (error) {
    ElMessage.error(errorMessage(error, '创建资金账户失败。'))
  } finally {
    accountSaving.value = false
  }
}

async function createCategory(): Promise<void> {
  const type = form.type
  try {
    const { value } = await ElMessageBox.prompt(`为${type === 'income' ? '收入' : '支出'}创建一个分类。`, '新增收支分类', {
      confirmButtonText: '创建', cancelButtonText: '取消', inputPlaceholder: type === 'income' ? '例如：工资' : '例如：餐饮',
      inputValidator: (input: string) => input.trim().length > 0 && input.trim().length <= 80,
      inputErrorMessage: '分类名称不能为空且不能超过 80 个字符。',
    })
    const created = await saveFinanceCategory(userId.value, { transactionType: type, name: value }, mode.value)
    if (type === 'income') incomeCategories.value.push(created)
    else expenseCategories.value.push(created)
    form.categoryId = created.id
    ElMessage.success('收支分类已创建。')
  } catch (error) {
    if (!isCancel(error)) ElMessage.error(errorMessage(error, '创建收支分类失败。'))
  }
}

function sumByType(items: LocalTransaction[], type: EntryType): bigint {
  return items.reduce((total, item) => item.type === type ? total + BigInt(item.amountMinor) : total, 0n)
}
function currentMonth(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}
function todayLocal(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
function dateForSelectedMonth(): string {
  const today = todayLocal()
  return today >= monthRange.value.from && today <= monthRange.value.to ? today : monthRange.value.from
}
function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}
function isCancel(error: unknown): boolean { return error === 'cancel' || error === 'close' }
</script>

<template>
  <div class="business-page finance-page">
    <div class="page-heading business-heading">
      <div>
        <div class="section-eyebrow">PERSONAL FINANCE</div>
        <h1>记账管理</h1>
        <p>清晰记录每一笔收入与支出，掌握日常现金流。</p>
      </div>
      <div class="heading-actions">
        <el-button plain @click="openAccountDialog"><Wallet :size="15" /> 新增账户</el-button>
        <el-button type="primary" :icon="Plus" @click="createTransaction">记一笔</el-button>
      </div>
    </div>

    <el-alert
      v-if="!cloudEnabled"
      type="info"
      :closable="false"
      show-icon
      title="本机预览模式"
      description="账单、账户和分类保存在当前浏览器。登录并完成云端配置后，数据才会写入 Supabase。"
      class="mode-alert"
    />

    <div class="finance-filter-bar">
      <div class="finance-filter-label"><CalendarDays :size="16" /> 统计月份</div>
      <el-date-picker v-model="month" type="month" value-format="YYYY-MM" placeholder="选择月份" />
      <el-select v-model="selectedCurrency" style="width: 120px">
        <el-option v-for="currency in currencies" :key="currency" :label="currency" :value="currency" />
      </el-select>
      <el-button text :icon="RefreshCw" :loading="loading" @click="refreshAll">刷新</el-button>
    </div>

    <div class="finance-summary-grid">
      <div class="finance-summary-card">
        <div class="finance-summary-top"><span>本月收入</span><div class="finance-summary-icon is-income"><ArrowDownLeft :size="18" /></div></div>
        <strong class="is-income-text">{{ formatMinorAmount(incomeTotal, selectedCurrency) }}</strong>
        <small>{{ month }} · {{ selectedCurrency }}</small>
      </div>
      <div class="finance-summary-card">
        <div class="finance-summary-top"><span>本月支出</span><div class="finance-summary-icon is-expense"><ArrowUpRight :size="18" /></div></div>
        <strong class="is-expense-text">{{ formatMinorAmount(expenseTotal, selectedCurrency) }}</strong>
        <small>{{ month }} · {{ selectedCurrency }}</small>
      </div>
      <div class="finance-summary-card">
        <div class="finance-summary-top"><span>本月结余</span><div class="finance-summary-icon is-net"><Wallet :size="18" /></div></div>
        <strong :class="netTotal >= 0n ? 'is-income-text' : 'is-expense-text'">{{ formatMinorAmount(netTotal, selectedCurrency) }}</strong>
        <small>收入减去支出，不含账户期初余额</small>
      </div>
    </div>

    <div class="finance-content-grid">
      <section class="finance-panel">
        <div class="finance-panel-heading">
          <div><h2>收支明细</h2><span>{{ visibleTransactions.length }} 笔 · {{ selectedCurrency }}</span></div>
          <el-button type="primary" plain size="small" @click="createTransaction"><Plus :size="14" /> 记一笔</el-button>
        </div>
        <div v-if="loading && !visibleTransactions.length" class="business-loading">正在读取账单…</div>
        <el-empty v-else-if="!visibleTransactions.length" description="本月暂无账单" :image-size="82">
          <el-button type="primary" plain size="small" @click="createTransaction">添加第一笔</el-button>
        </el-empty>
        <div v-else class="finance-transaction-list">
          <article v-for="item in pagedTransactions" :key="item.id" class="finance-transaction-row">
            <div class="transaction-type-icon" :class="item.type === 'income' ? 'is-income' : 'is-expense'">
              <ArrowDownLeft v-if="item.type === 'income'" :size="17" />
              <ArrowUpRight v-else :size="17" />
            </div>
            <div class="transaction-description">
              <strong>{{ categoryName.get(item.categoryId ?? '') || (item.type === 'income' ? '未分类收入' : '未分类支出') }}</strong>
              <span>{{ item.note || accountName.get(item.accountId ?? '') || '未添加备注' }}</span>
            </div>
            <div class="transaction-amount-block">
              <strong :class="item.type === 'income' ? 'is-income-text' : 'is-expense-text'">
                {{ item.type === 'income' ? '+' : '−' }}{{ formatMinorAmount(item.amountMinor, item.currency) }}
              </strong>
              <span>{{ item.occurredAt }}</span>
            </div>
            <div class="transaction-actions">
              <el-button text circle aria-label="编辑账单" @click="editTransaction(item)"><Pencil :size="15" /></el-button>
              <el-button text circle type="danger" aria-label="删除账单" @click="removeTransaction(item)"><Trash2 :size="15" /></el-button>
            </div>
          </article>
        </div>
        <el-pagination
          v-if="visibleTransactions.length > 50"
          v-model:current-page="transactionPage"
          :page-size="50"
          :total="visibleTransactions.length"
          layout="prev, pager, next"
          small
          background
          class="finance-pagination"
        />
      </section>

      <aside class="finance-side-column">
        <section class="finance-panel finance-accounts-panel">
          <div class="finance-panel-heading"><div><h2>资金账户</h2><span>{{ accounts.length }} 个账户</span></div><Wallet :size="18" /></div>
          <div v-if="accounts.length" class="finance-account-list">
            <div v-for="account in accounts" :key="account.id" class="finance-account-row">
              <div class="account-avatar"><Wallet :size="16" /></div>
              <div><strong>{{ account.name }}</strong><span>{{ account.currency }}</span></div>
              <el-tag size="small" effect="plain">{{ account.isArchived ? '已归档' : '正常' }}</el-tag>
            </div>
          </div>
          <el-empty v-else description="尚未创建账户" :image-size="66" />
          <el-button class="add-account-button" plain @click="openAccountDialog"><Plus :size="14" /> 新增账户</el-button>
        </section>

        <section class="finance-panel">
          <div class="finance-panel-heading"><div><h2>收支分类</h2><span>按类型分别管理</span></div><Tags :size="18" /></div>
          <div class="finance-category-block">
            <div class="finance-category-title">支出分类 <el-button text size="small" @click="form.type = 'expense'; void createCategory()">新增</el-button></div>
            <div class="finance-category-tags"><el-tag v-for="item in expenseCategories" :key="item.id" effect="plain">{{ item.name }}</el-tag><span v-if="!expenseCategories.length">暂无分类</span></div>
          </div>
          <div class="finance-category-block">
            <div class="finance-category-title">收入分类 <el-button text size="small" @click="form.type = 'income'; void createCategory()">新增</el-button></div>
            <div class="finance-category-tags"><el-tag v-for="item in incomeCategories" :key="item.id" effect="plain" type="success">{{ item.name }}</el-tag><span v-if="!incomeCategories.length">暂无分类</span></div>
          </div>
        </section>
      </aside>
    </div>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑账单' : '新增账单'" width="min(560px, 94vw)" destroy-on-close>
      <el-form label-position="top">
        <el-form-item label="收支类型" required>
          <el-radio-group :model-value="form.type" @update:model-value="changeTransactionType">
            <el-radio-button value="expense">支出</el-radio-button>
            <el-radio-button value="income">收入</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="金额" required>
          <el-input v-model="form.amount" inputmode="decimal" placeholder="0.00">
            <template #prepend>{{ form.currency }}</template>
          </el-input>
          <div class="form-help">最多保留两位小数，金额必须大于 0。</div>
        </el-form-item>
        <div class="form-two-columns">
          <el-form-item label="交易日期" required>
            <el-date-picker v-model="form.occurredAt" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
          </el-form-item>
          <el-form-item label="币种" required>
            <el-select v-model="form.currency" :disabled="Boolean(form.accountId)" style="width: 100%">
              <el-option label="人民币 CNY" value="CNY" />
              <el-option label="新加坡元 SGD" value="SGD" />
              <el-option label="美元 USD" value="USD" />
            </el-select>
          </el-form-item>
        </div>
        <div class="form-two-columns">
          <el-form-item label="收支分类">
            <el-select v-model="form.categoryId" clearable placeholder="未分类" style="width: 100%">
              <el-option v-for="category in currentCategories" :key="category.id" :label="category.name" :value="category.id" />
            </el-select>
            <el-button text size="small" @click="createCategory">新增当前类型分类</el-button>
          </el-form-item>
          <el-form-item label="资金账户">
            <el-select v-model="form.accountId" clearable placeholder="不指定账户" style="width: 100%" @change="changeAccount">
              <el-option v-for="account in selectableAccounts" :key="account.id" :label="`${account.name} (${account.currency})`" :value="account.id" />
            </el-select>
          </el-form-item>
        </div>
        <el-form-item label="备注">
          <el-input v-model="form.note" type="textarea" :rows="3" maxlength="2000" show-word-limit placeholder="记录交易说明…" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitTransaction">保存账单</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="accountDialogVisible" title="新增资金账户" width="min(440px, 92vw)" destroy-on-close>
      <el-form label-position="top">
        <el-form-item label="账户名称" required><el-input v-model="accountForm.name" maxlength="80" placeholder="例如：现金、银行卡、电子钱包" /></el-form-item>
        <el-form-item label="账户币种" required>
          <el-select v-model="accountForm.currency" style="width: 100%">
            <el-option label="人民币 CNY" value="CNY" />
            <el-option label="新加坡元 SGD" value="SGD" />
            <el-option label="美元 USD" value="USD" />
          </el-select>
        </el-form-item>
        <el-alert type="info" :closable="false" title="账户期初余额暂设为 0.00，后续版本会增加余额调整和账户对账功能。" />
      </el-form>
      <template #footer>
        <el-button @click="accountDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="accountSaving" @click="submitAccount">创建账户</el-button>
      </template>
    </el-dialog>
  </div>
</template>
