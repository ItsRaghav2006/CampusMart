import { useQuery } from "../api/useQuery";
import { Link } from "react-router-dom";
import { useContext, useState } from "react";
import { AuthContext } from "../context/auth";
import {
  CategoryTiles,
  Icon,
  ProductGrid,
  SearchBar,
  Status,
} from "../components/Marketplace";
import { Recommendations } from "./Discovery";

export default function Home() {
  const { user } = useContext(AuthContext);
  const [category, setCategory] = useState("");
  const categories = useQuery("/categories").data || [];
  const listings = useQuery("/products", { category });
  return (
    <main className="market-home">
      <section className="campus-hero">
        <div className="hero-copy">
          <span className="hero-sticker">Buy · Sell · Discover</span>
          <h1>
            Stuff worth
            <br />
            <mark>sharing.</mark>
          </h1>
          <p>
            Buy, sell and discover pre-loved essentials with students on your
            campus.
          </p>
          <div className="hero-actions">
            <Link className="btn primary-action" to="/discover">
              Explore Marketplace <Icon name="arrow" />
            </Link>
            <Link
              className="btn secondary-action"
              to={user?.role === "student" ? "/add-product" : "/register"}
            >
              Sell an Item <span aria-hidden="true">+</span>
            </Link>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-blue" />
          <div className="hero-grid" />
          <img src="/campus-hero.webp" alt="" fetchPriority="high" />
          <span className="campus-stamp">
            <Icon name="pin" /> Campus
            <br /> finds
          </span>
          <span className="hero-arrow">⤴</span>
        </div>
      </section>
      <div className="market-wrap home-search">
        <SearchBar />
      </div>
      <div className="market-wrap">
        <CategoryTiles categories={categories} />
        <section className="market-section">
          <div className="section-bar">
            <h2>Fresh on Campus</h2>
            <div className="filter-chips" aria-label="Fresh listings category">
              {[{ _id: "", name: "All" }, ...categories.slice(0, 4)].map(
                (c) => (
                  <button
                    key={c._id}
                    aria-pressed={category === c._id}
                    onClick={() => setCategory(c._id)}
                  >
                    {c.name}
                  </button>
                ),
              )}
            </div>
            <Link
              className="accent-link"
              to={category ? "/discover?category=" + category : "/discover"}
            >
              See all finds <Icon name="arrow" />
            </Link>
          </div>
          {listings.error ? (
            <Status error>
              Could not load listings.{" "}
              <Link to="/discover">Open marketplace</Link>
            </Status>
          ) : !listings.data ? (
            <div className="product-grid compact" aria-label="Loading listings">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="skeleton product-skeleton" />
              ))}
            </div>
          ) : listings.data.products.length ? (
            <ProductGrid items={listings.data.products} compact wishes />
          ) : (
            <Status>No available listings in this category.</Status>
          )}
        </section>
        <Recommendations surface="trending" hideEmpty />
        {user && (
          <div key={user._id}>
            <Recommendations surface="personal" hideEmpty />
            <Recommendations surface="recent" hideEmpty />
          </div>
        )}
        <section className="assistant-banner">
          <div>
            <h2>Need help finding it?</h2>
            <p>Compare listings, set a budget or search with a photo.</p>
          </div>
          <Link className="btn primary-action" to="/intelligence">
            Open shopping tools <Icon name="arrow" />
          </Link>
        </section>
      </div>
    </main>
  );
}
