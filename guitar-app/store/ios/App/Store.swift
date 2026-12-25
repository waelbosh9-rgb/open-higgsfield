import Foundation
import StoreKit

/// App Store purchases. Two products open the whole school: one by the year, one for life.
@MainActor
final class Store {
    /// These ids must be the same in App Store Connect.
    static let year = "full_year", life = "full_life"

    var changed: (String) -> Void = { _ in }
    private var products: [Product] = []
    private var updates: Task<Void, Never>?

    /// The last answer from the App Store, so the school also opens without internet.
    private(set) var full: Bool {
        get { UserDefaults.standard.bool(forKey: "full") }
        set { UserDefaults.standard.set(newValue, forKey: "full") }
    }

    init() {
        // Purchases approved later, for example by a parent, arrive here.
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let t) = result { await t.finish() }
                await self?.check()
                self?.changed("")
            }
        }
    }

    deinit { updates?.cancel() }

    /// The offers with the price in the buyer's own money.
    var offers: [[String: Any]] {
        products.sorted { $0.price < $1.price }.map { ["id": $0.id, "price": $0.displayPrice, "year": $0.id == Self.year] }
    }

    /// Asks the App Store again what was bought and what the prices are.
    func refresh(asked: Bool) async {
        var reached = true
        if asked { do { try await AppStore.sync() } catch { reached = false } }
        if products.isEmpty { products = (try? await Product.products(for: [Self.year, Self.life])) ?? [] }
        await check()
        changed(asked ? full ? "bought" : reached ? "none" : "offline" : "")
    }

    private func check() async {
        var own = false
        for await result in Transaction.currentEntitlements {
            if case .verified(let t) = result, t.revocationDate == nil, [Self.year, Self.life].contains(t.productID) { own = true }
        }
        full = own
    }

    func buy(_ id: String) async {
        guard let product = products.first(where: { $0.id == id }) else { return await refresh(asked: false) }
        do {
            switch try await product.purchase() {
            case .success(.verified(let t)): await t.finish(); await check(); changed(full ? "bought" : "failed")
            case .success(.unverified): changed("failed")
            case .pending: changed("waiting")
            case .userCancelled: break
            @unknown default: break
            }
        } catch { changed("failed") }
    }
}
