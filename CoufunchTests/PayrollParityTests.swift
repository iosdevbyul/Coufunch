import XCTest
@testable import Coufunch

@MainActor
final class PayrollParityTests: XCTestCase {
    private struct Fixture: Decodable {
        let name: String
        let start, mode, error, month, enrollment: String?
        let duration, scheduled, rate, fixed, gross, pensionBase, healthBase: Int?
        let breaks: [[Int]]?
        let holiday: Bool?
        let days: [String]?
        let expected: [String: Int]?
    }

    func testSharedCalculations() throws {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "calculation-cases", withExtension: "json"))
        let cases = try JSONDecoder().decode([Fixture].self, from: Data(contentsOf: url))
        XCTAssertFalse(cases.isEmpty)
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Asia/Seoul")!
        let formatter = ISO8601DateFormatter()
        func date(_ local: String) throws -> Date {
            try XCTUnwrap(formatter.date(from: local + ":00+09:00"))
        }
        // Normalize only Decimal division residue before comparing whole won.
        // Direct intValue can return zero for long repeating decimals.
        func won(_ value: Decimal) -> Int {
            var raw = value
            var normalized = Decimal.zero
            var integral = Decimal.zero
            NSDecimalRound(&normalized, &raw, 18, .plain)
            NSDecimalRound(&integral, &normalized, 0, .down)
            return NSDecimalNumber(decimal: integral).intValue
        }
        for row in cases {
            var actual: [String: Int] = [:]
            if let gross = row.gross {
                let amount = Decimal(gross)
                let flat = EstimatedTakeHomeCalculator.calculate(gross: amount, shifts: [])
                let enrollment: InsuranceEnrollment = row.enrollment == "enrolled" ? .enrolled :
                    (row.enrollment == "notEnrolled" ? .notEnrolled : .unknown)
                let profile = DailyWorkerInsuranceEstimator.estimate(gross: amount,
                    pensionEnrollment: enrollment, healthEnrollment: enrollment,
                    pensionBase: row.pensionBase.map { Decimal($0) }, healthBase: row.healthBase.map { Decimal($0) })
                actual = ["flatNet": won(flat.net), "employment": won(profile.employment)]
                actual["profileNet"] = profile.estimatedNet.map(won)
            } else if let days = row.days {
                let workplace = Workplace(name: "Warehouse")
                let sessions = try days.map { day in
                    let start = try date(day + "T09:00")
                    return WorkSession(workplaceID: workplace.id, startAt: start, endAt: start.addingTimeInterval(3600),
                                       status: .completed, hourlyRateSnapshot: 10000)
                }
                let rule = IncentiveRule(workplaceID: workplace.id, name: "Weekly", period: .weekly,
                                         requiredAttendanceDays: 5, amount: 80000)
                let summary = WorkFinanceSummary.summarize(month: try date(XCTUnwrap(row.month) + "-01T00:00"),
                    sessions: sessions, breaks: [], workplaces: [workplace], settings: [], rules: [rule],
                    manual: [], calendar: calendar)
                actual = ["total": won(summary.total), "days": summary.completedDays,
                          "bonus": won(summary.automaticIncentives), "average": won(summary.dailyAverage)]
            } else {
                let start = try date(XCTUnwrap(row.start))
                func offset(_ minutes: Int) -> Date { start.addingTimeInterval(Double(minutes * 60)) }
                let shift = WorkSession(workplaceID: UUID(), startAt: start, endAt: row.duration.map(offset),
                    status: .completed, payMode: try XCTUnwrap(PayCalculationMode(rawValue: row.mode ?? "customHourly")),
                    hourlyRateSnapshot: row.rate.map { Decimal($0) }, fixedDailyPaySnapshot: row.fixed.map { Decimal($0) },
                    scheduledEndAt: row.scheduled.map(offset))
                let rests = (row.breaks ?? []).map { WorkBreak(sessionID: shift.id, startAt: offset($0[0]), endAt: offset($0[1])) }
                let holiday = HolidayWorkMinutes.calculate(session: shift, breaks: rests,
                    holidayDates: row.holiday == true ? [String(row.start!.prefix(10))] : [])
                do {
                    let pay = try WorkPayCalculator.calculate(session: shift, breaks: rests,
                        calendar: calendar, holidayPaidMinutes: holiday)
                    actual = ["worked": pay.workedMinutes, "night": pay.nightMinutes, "overtime": pay.overtimeMinutes,
                              "base": won(pay.basePay), "nightPay": won(pay.nightPremium), "extra": won(pay.overtimePremium),
                              "holidayPay": won(pay.holidayPremium), "total": won(pay.total)]
                } catch let error as PayCalculationError {
                    XCTAssertEqual(String(describing: error), row.error, row.name)
                    continue
                }
            }
            XCTAssertEqual(actual, row.expected, row.name)
        }
    }
}
