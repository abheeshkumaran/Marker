'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const DAYS_KEY = 'daily-savings-days';

function formatAmount(amount) {
    return Number(amount).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function daysThisMonth() {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
}

function SummaryCard({ label, value, hint }) {
    return (
        <div className="rounded-lg bg-white p-4 shadow-sm">
            <p className="text-sm font-medium text-gray-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
            {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
        </div>
    );
}

export default function DailySavingsPage() {
    const [payments, setPayments] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [days, setDays] = useState(() => String(daysThisMonth()));
    const [income, setIncome] = useState('');
    const [showPayments, setShowPayments] = useState(false);

    useEffect(() => {
        try {
            const saved = window.localStorage.getItem(DAYS_KEY);
            if (saved) setDays(saved);
        } catch {
            // Without storage the page just starts from this month's length.
        }

        async function loadPayments() {
            try {
                const response = await fetch('/api/payments', { cache: 'no-store' });
                const result = await response.json();
                if (!response.ok) throw new Error(result.error || 'Unable to load payments.');
                setPayments(
                    result.payments
                        .filter((payment) => payment.status === 'pending')
                        .sort((a, b) => a.dueDay - b.dueDay),
                );
            } catch (error) {
                setErrorMessage(error.message || 'Unable to load payments.');
            } finally {
                setIsLoading(false);
            }
        }
        loadPayments();
    }, []);

    function changeDays(value) {
        setDays(value);
        try {
            window.localStorage.setItem(DAYS_KEY, value);
        } catch {
            return;
        }
    }

    const dayCount = Number(days);
    const validDays = Number.isInteger(dayCount) && dayCount >= 1 && dayCount <= 31;
    const monthlyTotal = payments.reduce((sum, payment) => sum + payment.duePayment, 0);
    const dailyTotal = validDays ? monthlyTotal / dayCount : null;
    const perDay = (amount) => (validDays ? formatAmount(amount / dayCount) : '—');
    const leftOver = income !== '' && validDays ? Number(income) - dailyTotal : null;

    return (
        <main className="min-h-screen bg-gray-100 p-6">
            <div className="mx-auto max-w-5xl space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Daily Savings</h1>
                    <p className="text-sm text-gray-500">
                        How much to set aside each day to cover your pending monthly payments.
                    </p>
                </div>

                <section className="rounded-lg bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-start gap-3">
                        <label className="block w-40 text-sm font-medium text-gray-700">
                            Days to save over
                            <input
                                type="number"
                                min="1"
                                max="31"
                                step="1"
                                value={days}
                                onChange={(event) => changeDays(event.target.value)}
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            />
                        </label>
                        <label className="block w-40 text-sm font-medium text-gray-700">
                            Today&apos;s income
                            <input
                                type="number"
                                min="0"
                                step="any"
                                value={income}
                                onChange={(event) => setIncome(event.target.value)}
                                placeholder="e.g. 100"
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            />
                        </label>
                    </div>
                    {!validDays && (
                        <p role="alert" className="mt-2 text-sm text-red-600">
                            Enter a whole number of days from 1 to 31.
                        </p>
                    )}
                    {leftOver !== null && (
                        <p
                            className={
                                'mt-3 rounded-md p-2 text-sm ' +
                                (leftOver >= 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800')
                            }
                        >
                            {leftOver >= 0
                                ? `Save ${formatAmount(dailyTotal)} today and ${formatAmount(leftOver)} is left to spend.`
                                : `Today's income is ${formatAmount(-leftOver)} short of the ${formatAmount(dailyTotal)} you need to save.`}
                        </p>
                    )}
                </section>

                {errorMessage && (
                    <p role="alert" className="text-sm text-red-600">
                        {errorMessage}
                    </p>
                )}

                {isLoading ? (
                    <p className="text-sm text-gray-500">Loading payments...</p>
                ) : (
                    <>
                        <div className="grid gap-4 sm:grid-cols-3">
                            <SummaryCard
                                label="Save per day"
                                value={validDays ? formatAmount(dailyTotal) : '—'}
                                hint={validDays ? `Monthly total ÷ ${dayCount} days` : undefined}
                            />
                            <SummaryCard label="Monthly total" value={formatAmount(monthlyTotal)} />
                            <SummaryCard label="Pending payments" value={payments.length} />
                        </div>

                        <div>
                            <button
                                type="button"
                                onClick={() => setShowPayments((visible) => !visible)}
                                aria-expanded={showPayments}
                                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                            >
                                {showPayments ? 'Hide pending payments' : 'Show all pending payments'}
                            </button>
                        </div>

                        {showPayments && (
                            <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-gray-200 bg-gray-50 text-gray-500">
                                            <th className="px-4 py-3 font-medium">Due day</th>
                                            <th className="px-4 py-3 font-medium">Payment</th>
                                            <th className="px-4 py-3 text-right font-medium">Monthly amount</th>
                                            <th className="px-4 py-3 font-medium">Paid</th>
                                            <th className="px-4 py-3 text-right font-medium">Save per day</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {payments.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} className="px-4 py-6 text-gray-500">
                                                    No pending payments. Add them in{' '}
                                                    <Link href="/payments" className="text-indigo-600 hover:underline">
                                                        Payment Reminder
                                                    </Link>
                                                    .
                                                </td>
                                            </tr>
                                        ) : (
                                            payments.map((payment) => (
                                                <tr key={payment.id} className="border-b border-gray-100 last:border-0">
                                                    <td className="whitespace-nowrap px-4 py-3 text-gray-900">
                                                        {payment.dueDay}
                                                    </td>
                                                    <td className="px-4 py-3 font-medium text-gray-900">
                                                        {payment.transferTo}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-900">
                                                        {formatAmount(payment.duePayment)}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 font-mono text-gray-600">
                                                        {payment.paidCount}/{payment.noOfPendings}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900">
                                                        {perDay(payment.duePayment)}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                    {payments.length > 0 && (
                                        <tfoot>
                                            <tr className="border-t border-gray-200 bg-gray-50 font-semibold text-gray-900">
                                                <td colSpan={2} className="px-4 py-3">
                                                    Total
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 text-right">
                                                    {formatAmount(monthlyTotal)}
                                                </td>
                                                <td />
                                                <td className="whitespace-nowrap px-4 py-3 text-right">
                                                    {perDay(monthlyTotal)}
                                                </td>
                                            </tr>
                                        </tfoot>
                                    )}
                                </table>
                            </div>
                        )}
                    </>
                )}
            </div>
        </main>
    );
}
