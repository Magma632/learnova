import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, BarChart3, BookOpen, BadgeCheck, Check, ChevronDown, ChevronRight,
  CircleCheck, Clock3, Compass, CreditCard, Download, Globe2, GraduationCap, LayoutDashboard,
  Lock, Mail, Menu, Play, Plus, Search, ShieldCheck, Sparkles, Star, Upload, Users, X
} from "lucide-react";
import { api, formatMoney } from "./api.js";

const demoVideo = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";
const money = (paise) => formatMoney(paise || 0);
const cx = (...parts) => parts.filter(Boolean).join(" ");

function App() {
  const [user, setUser] = useState(null);
  const [sessionReady, setSessionReady] = useState(false);
  const location = useLocation();
  useEffect(() => {
    let alive = true;
    api.me().then((result) => { if (alive) setUser(result.user); }).catch(() => {
      if (alive) setUser(null);
    }).finally(() => { if (alive) setSessionReady(true); });
    return () => { alive = false; };
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);
  return (
    <div className="app-shell">
      <SiteHeader user={user} setUser={setUser} />
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/courses/:slug" element={<CoursePage user={user} />} />
          <Route path="/learn/:slug" element={<LearnPage user={user} />} />
          <Route path="/dashboard" element={<StudentDashboard user={user} sessionReady={sessionReady} />} />
          <Route path="/teach" element={<InstructorDashboard user={user} sessionReady={sessionReady} />} />
          <Route path="/login" element={<AuthPage mode="login" setUser={setUser} />} />
          <Route path="/register" element={<AuthPage mode="register" setUser={setUser} />} />
          <Route path="/verify-email" element={<VerifyEmailPage setUser={setUser} />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <SiteFooter />
    </div>
  );
}

function SiteHeader({ user, setUser }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const accountPath = user?.role === "instructor" ? "/teach" : "/dashboard";
  async function signOut() {
    await api.logout().catch(() => {});
    setUser(null);
    setMenuOpen(false);
    navigate("/");
  }
  return (
    <header className="site-header">
      <div className="nav-wrap">
        <Link to="/" className="brand" aria-label="Learnova home">
          <span className="brand-mark"><GraduationCap size={19} strokeWidth={2.4} /></span>
          <span>learnova<span className="brand-period">.</span></span>
        </Link>
        <nav className={cx("main-nav", menuOpen && "is-open")}>
          <NavLink to="/catalog" onClick={() => setMenuOpen(false)}>Explore courses</NavLink>
          <a href="/#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
          {user?.role === "instructor" && <NavLink to="/teach" onClick={() => setMenuOpen(false)}>Teach</NavLink>}
        </nav>
        <div className="nav-actions">
          <Link className="nav-search" to="/catalog" aria-label="Search courses"><Search size={18} /></Link>
          {user ? (
            <div className="account-menu">
              <Link to={accountPath} className="avatar-button" aria-label="Open dashboard">
                {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : user.name.slice(0, 1).toUpperCase()}
              </Link>
              <button className="nav-signout" onClick={signOut}>Sign out</button>
            </div>
          ) : (
            <>
              <Link to="/login" className="nav-login">Log in</Link>
              <Link to="/register" className="button button-dark button-small">Get started <ArrowRight size={15} /></Link>
            </>
          )}
          <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close menu" : "Open menu"}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <Link to="/" className="brand"><span className="brand-mark"><GraduationCap size={18} /></span><span>learnova<span className="brand-period">.</span></span></Link>
        <p>Curiosity looks good on you.</p>
        <div className="footer-links"><Link to="/catalog">Browse courses</Link><Link to="/register">Become an instructor</Link></div>
        <span className="footer-copy">© {new Date().getFullYear()} Learnova</span>
      </div>
    </footer>
  );
}

function HomePage() {
  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  useEffect(() => {
    api.courses({ limit: 3 }).then((data) => setCourses(data.courses)).catch(() => setCourses([])).finally(() => setCoursesLoading(false));
  }, []);
  return (
    <>
      <section className="hero">
        <div className="hero-grid">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> A little room to grow</div>
            <h1>Learn what moves <em>you.</em></h1>
            <p className="hero-lede">Small steps. Useful skills. A fresh kind of momentum. Find your next good idea and give it a place to grow.</p>
            <div className="hero-actions">
              <Link to="/catalog" className="button button-dark">Explore courses <ArrowRight size={17} /></Link>
              <Link to="/register?role=instructor" className="text-link">Share what you know <ArrowUpRight size={16} /></Link>
            </div>
            <div className="hero-proof">
              <div className="proof-avatars"><span>MC</span><span>JR</span><span>AP</span><span className="proof-more">+</span></div>
              <p><strong>Made for curious people</strong><br /><span>Learn at your pace, in your own way</span></p>
            </div>
          </div>
          <div className="hero-art">
            <div className="hero-photo"></div>
            <div className="hero-note note-top"><span className="note-icon"><Sparkles size={16} /></span><span><strong>Keep your spark</strong><small>One lesson at a time</small></span></div>
            <div className="hero-progress-card">
              <div className="progress-card-top"><div><span className="card-kicker">YOUR NEXT CHAPTER</span><strong>Creative practice</strong></div><span className="play-chip"><Play size={14} fill="currentColor" /></span></div>
              <div className="progress-meta"><span>3 of 8 lessons</span><span>38%</span></div>
              <div className="progress-track"><span style={{ width: "38%" }} /></div>
              <div className="progress-card-bottom"><span><Clock3 size={14} /> 16 min left</span><span className="tiny-check"><Check size={13} /></span></div>
            </div>
            <div className="hero-stamp"><span>LEARN<br />WITH<br />INTENTION</span><Sparkles size={17} /></div>
          </div>
        </div>
        <div className="hero-bottom">
          <span>LEARNING THAT FITS YOUR LIFE</span>
          <div className="hero-bottom-line" />
          <span>DESIGNED FOR REAL PROGRESS</span>
        </div>
      </section>

      <section className="value-strip">
        <div><span className="value-icon"><Compass size={20} /></span><span><strong>Pick your path</strong><small>Explore what feels useful now.</small></span></div>
        <div><span className="value-icon"><Clock3 size={20} /></span><span><strong>Go at your pace</strong><small>Short lessons, steady progress.</small></span></div>
        <div><span className="value-icon"><BadgeCheck size={20} /></span><span><strong>Make it yours</strong><small>Learn by doing, keep what works.</small></span></div>
      </section>

      <section className="section courses-section">
        <SectionHeading eyebrow="THE GOOD STUFF" title={<>A skill worth <em>keeping.</em></>} description="A few places to start. Pick the one that speaks to today." action={<Link to="/catalog" className="text-link">See all courses <ArrowRight size={16} /></Link>} />
        {coursesLoading ? <CourseCardSkeleton count={3} /> : courses.length ? <div className="course-grid course-grid-three">{courses.map((course, index) => <CourseCard key={course.id} course={course} index={index} />)}</div> : <EmptyState icon={<Compass size={22} />} title="Your next course is taking shape" description="This learning shelf is ready for its first course." action={<Link to="/register?role=instructor" className="button button-outline">Start teaching <ArrowRight size={15} /></Link>} />}
      </section>

      <section className="manifesto" id="how-it-works">
        <div className="manifesto-image"><div className="manifesto-image-overlay"><span>YOUR TIME<br />IS YOURS.</span><div className="manifesto-sun" /></div></div>
        <div className="manifesto-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> A better kind of progress</div>
          <h2>Make space for the <em>next you.</em></h2>
          <p>Learning should feel like opening a door, not adding another thing to your list. Start with one small idea. Let it take you somewhere good.</p>
          <div className="manifesto-points">
            <div><span>01</span><p><strong>Find your thread</strong><small>Browse practical, human-made courses.</small></p></div>
            <div><span>02</span><p><strong>Take one step</strong><small>Short lessons fit around your day.</small></p></div>
            <div><span>03</span><p><strong>Carry it forward</strong><small>See your progress, keep your momentum.</small></p></div>
          </div>
          <Link to="/catalog" className="button button-light">Find your next course <ArrowRight size={16} /></Link>
        </div>
      </section>

      <section className="teacher-cta">
        <div className="teacher-cta-mark"><GraduationCap size={27} /></div>
        <div><span className="eyebrow">FOR THE PEOPLE WHO KNOW</span><h2>Good at something? <em>Pass it on.</em></h2><p>Turn your know-how into a course that helps someone else take their next step.</p></div>
        <Link to="/register?role=instructor" className="button button-dark">Start teaching <ArrowRight size={16} /></Link>
        <span className="cta-orbit orbit-one" /><span className="cta-orbit orbit-two" />
      </section>
    </>
  );
}

function SectionHeading({ eyebrow, title, description, action }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>;
}

function CourseCard({ course, index = 0 }) {
  const images = [
    "https://images.unsplash.com/photo-1559028012-481c04fa702d?auto=format&fit=crop&w=900&q=82",
    "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=900&q=82",
    "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=82"
  ];
  return (
    <Link to={"/courses/" + course.slug} className="course-card">
      <div className={"course-card-image tint-" + (index % 4)}>
        {course.thumbnailUrl ? <img src={course.thumbnailUrl} alt="" loading="lazy" /> : <img src={images[index % images.length]} alt="" loading="lazy" />}
        <span className="course-category">{course.category}</span>
        <span className="course-card-arrow"><ArrowUpRight size={18} /></span>
      </div>
      <div className="course-card-body">
        <div className="course-card-meta"><span>{course.level || "All levels"}</span><span className="meta-dot" /><span>{course.lessonCount || 0} lessons</span></div>
        <h3>{course.title}</h3>
        <p>{course.subtitle}</p>
        <div className="course-card-footer"><span className="instructor-mini"><span className="mini-avatar">{course.instructor?.name?.slice(0, 1) || "L"}</span>{course.instructor?.name || "Learnova educator"}</span><strong>{money(course.priceInPaise)}</strong></div>
      </div>
    </Link>
  );
}

function CourseCardSkeleton({ count = 3 }) {
  return <div className="course-grid course-grid-three">{Array.from({ length: count }).map((_, index) => <div className="course-skeleton" key={index}><div /><span /><span /><span /></div>)}</div>;
}

function CatalogPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [level, setLevel] = useState("All levels");
  const [sort, setSort] = useState("newest");
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const categories = ["All", "Development", "Design", "Business", "Personal growth"];
  useEffect(() => {
    let alive = true;
    setLoading(true);
    const timer = setTimeout(() => api.courses({ q: search, category, level, sort }).then((data) => {
      if (alive) setCourses(data.courses);
    }).catch(() => {
      if (alive) setCourses([]);
    }).finally(() => { if (alive) setLoading(false); }), search ? 230 : 0);
    return () => { alive = false; clearTimeout(timer); };
  }, [search, category, level, sort]);
  return (
    <div className="catalog-page page-frame">
      <div className="catalog-hero"><span className="eyebrow"><span className="eyebrow-dot" /> YOUR NEXT GOOD IDEA</span><h1>Find your <em>next thing.</em></h1><p>A growing library of useful skills and good people to learn them from.</p>
        <label className="catalog-search"><Search size={19} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="What would you like to learn?" /><span>⌘ K</span></label>
      </div>
      <div className="catalog-toolbar">
        <div className="category-pills">{categories.map((item) => <button key={item} className={cx("category-pill", category === item && "active")} onClick={() => setCategory(item)}>{item}</button>)}</div>
        <div className="catalog-selects">
          <label><span>Level</span><select value={level} onChange={(event) => setLevel(event.target.value)}><option>All levels</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
          <label><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Newest</option><option value="popular">Popular</option><option value="price-low">Price: low to high</option></select></label>
        </div>
      </div>
      <div className="catalog-result-line"><span>{loading ? "Finding your courses…" : courses.length + " courses to explore"}</span><span>Made for your pace <Sparkles size={14} /></span></div>
      {loading ? <CourseCardSkeleton count={6} /> : courses.length ? <div className="course-grid catalog-grid">{courses.map((course, index) => <CourseCard key={course.id} course={course} index={index} />)}</div> : <EmptyState icon={<Compass size={22} />} title="No courses found just yet" description="Try another search or pick a different category." action={<button className="button button-outline" onClick={() => { setSearch(""); setCategory("All"); setLevel("All levels"); }}>Clear filters</button>} />}
    </div>
  );
}

function CoursePage({ user }) {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const navigate = useNavigate();
  const refresh = () => api.course(slug).then(setData).catch((err) => setError(err.message));
  useEffect(() => { refresh(); }, [slug]);
  const course = data?.course;
  async function enroll() {
    if (!user) return navigate("/login", { state: { from: "/courses/" + slug } });
    if (user.role !== "student") return setNotice("Switch to a student account to enroll in courses.");
    setBusy(true);
    try {
      if (!course.priceInPaise) {
        await api.enroll(course.id);
        navigate("/learn/" + course.slug);
        return;
      }
      await ensureRazorpayScript();
      const order = await api.createOrder(course.id);
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Learnova",
        description: course.title,
        order_id: order.orderId,
        prefill: { name: order.learnerName, email: order.learnerEmail },
        theme: { color: "#1a795e" },
        handler: async (response) => {
          try {
            await api.verifyPayment({ ...response, courseId: course.id });
            navigate("/learn/" + course.slug);
          } catch (err) { setNotice(err.message); }
        },
        modal: { ondismiss: () => setBusy(false) }
      });
      checkout.open();
    } catch (err) {
      setNotice(err.message);
      setBusy(false);
    }
  }
  async function sendReview(event) {
    event.preventDefault();
    try {
      await api.review(course.id, { rating: Number(rating), comment });
      setComment("");
      setNotice("Thanks for sharing what you think.");
      await refresh();
    } catch (err) { setNotice(err.message); }
  }
  if (error) return <div className="page-frame"><EmptyState title="We couldn't find this course" description={error} action={<Link to="/catalog" className="button button-dark">Browse courses</Link>} /></div>;
  if (!course) return <PageLoading />;
  const totalLessons = course.modules.reduce((total, unit) => total + unit.lessons.length, 0);
  return (
    <div className="course-detail-page">
      <div className="course-detail-top"><div className="breadcrumb"><Link to="/">Home</Link><ChevronRight size={14} /><Link to="/catalog">Courses</Link><ChevronRight size={14} /><span>{course.category}</span></div>
        <div className="course-detail-grid">
          <div className="course-detail-copy">
            <span className="eyebrow"><span className="eyebrow-dot" /> {course.category} · {course.level}</span>
            <h1>{course.title}</h1><p className="course-subtitle">{course.subtitle}</p>
            <div className="course-detail-stats"><span className="rating-value"><Star size={16} fill="currentColor" /> {data.ratingAverage ? data.ratingAverage.toFixed(1) : "New"} <small>({data.reviewCount} reviews)</small></span><span><Users size={16} /> {data.enrollmentCount} learners</span><span><Play size={15} /> {totalLessons} lessons</span><span><Globe2 size={15} /> {course.language}</span></div>
            <div className="course-author"><span className="author-avatar">{data.instructor?.name?.slice(0, 1) || "L"}</span><span>Created by <strong>{data.instructor?.name || "Learnova educator"}</strong><small>{data.instructor?.headline || "Independent educator"}</small></span></div>
          </div>
          <div className="course-cover">
            <img src={course.thumbnailUrl || "https://images.unsplash.com/photo-1559028012-481c04fa702d?auto=format&fit=crop&w=1200&q=85"} alt="" />
            <div className="course-cover-badge"><span><Sparkles size={15} /></span> YOUR NEXT GOOD THING</div>
          </div>
        </div>
      </div>
      <div className="course-body page-frame">
        <div className="course-main-column">
          <section className="content-panel about-panel"><span className="eyebrow">A NOTE BEFORE YOU BEGIN</span><h2>What you'll take away</h2><p>{course.description}</p>
            <div className="outcome-grid">{course.learningOutcomes.map((outcome) => <div key={outcome}><span className="outcome-check"><Check size={14} /></span><span>{outcome}</span></div>)}</div>
          </section>
          <section className="content-panel curriculum-panel">
            <div className="panel-title-row"><div><span className="eyebrow">THE COURSE MAP</span><h2>Room to explore</h2></div><span className="curriculum-count">{course.modules.length} parts · {totalLessons} lessons</span></div>
            {course.modules.map((unit, moduleIndex) => <div className="module-card" key={unit.id || unit.title}>
              <div className="module-heading"><span className="module-index">{String(moduleIndex + 1).padStart(2, "0")}</span><strong>{unit.title}</strong><span>{unit.lessons.length} lessons</span><ChevronDown size={16} /></div>
              {unit.lessons.map((lesson, lessonIndex) => <div className="lesson-row" key={lesson.id}><span className="lesson-play">{lesson.isPreview ? <Play size={13} fill="currentColor" /> : <Lock size={13} />}</span><span>{lesson.title}{lesson.isPreview && <small>Preview</small>}</span><span className="lesson-length">{lesson.durationSeconds ? Math.ceil(lesson.durationSeconds / 60) + " min" : "Lesson"}</span></div>)}
            </div>)}
          </section>
          {data.reviews?.length > 0 && <section className="content-panel reviews-panel"><div className="panel-title-row"><div><span className="eyebrow">KIND WORDS</span><h2>Notes from learners</h2></div><span className="review-average"><Star size={15} fill="currentColor" /> {data.ratingAverage.toFixed(1)}</span></div>
            {data.reviews.map((review) => <div className="review-row" key={review.id}><span className="review-avatar">{review.student?.name?.slice(0, 1) || "L"}</span><div><div className="review-name">{review.student?.name || "Learner"} <span>{Array.from({ length: review.rating }).map((_, index) => <Star key={index} size={12} fill="currentColor" />)}</span></div><p>{review.comment}</p></div></div>)}
          </section>}
          {data.enrolled && <form className="content-panel review-form" onSubmit={sendReview}><span className="eyebrow">AFTER THE LESSON</span><h2>Leave a little note</h2><div className="rating-picker">{[1, 2, 3, 4, 5].map((value) => <button type="button" key={value} onClick={() => setRating(value)} aria-label={value + " stars"}><Star size={22} fill={rating >= value ? "currentColor" : "none"} /></button>)}</div><textarea value={comment} onChange={(event) => setComment(event.target.value)} placeholder="What did you find useful?" required minLength={4} /><button className="button button-dark button-small" type="submit">Share review <ArrowRight size={15} /></button></form>}
        </div>
        <aside className="enroll-card"><div className="enroll-card-image"><img src={course.thumbnailUrl || "https://images.unsplash.com/photo-1559028012-481c04fa702d?auto=format&fit=crop&w=900&q=80"} alt="" /></div>
          <div className="enroll-card-content"><div className="enroll-price">{money(course.priceInPaise)}<span> lifetime access</span></div>
            <button className="button button-dark button-full" onClick={data.enrolled ? () => navigate("/learn/" + course.slug) : enroll} disabled={busy}>{busy ? "Getting things ready…" : data.enrolled ? "Continue learning" : course.priceInPaise ? "Enroll in course" : "Start learning for free"} <ArrowRight size={16} /></button>
            <p className="secure-note"><ShieldCheck size={15} /> {course.priceInPaise ? "Secure checkout powered by Razorpay" : "Free access, start whenever you like"}</p>
            <div className="includes-title">A little more about it</div>
            <div className="include-row"><Play size={15} /> {totalLessons} on-demand lessons</div><div className="include-row"><Clock3 size={15} /> Learn at your own pace</div><div className="include-row"><BadgeCheck size={15} /> Track progress as you go</div><div className="include-row"><Globe2 size={15} /> {course.language} language</div>
            {notice && <p className="inline-notice">{notice}</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}

function ensureRazorpayScript() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load secure checkout. Please try again."));
    document.body.appendChild(script);
  });
}

function LearnPage({ user }) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [progress, setProgress] = useState({ completedLessons: [], lastLessonId: "" });
  const [activeId, setActiveId] = useState("");
  const [notice, setNotice] = useState("");
  const lastSavedSecond = useRef(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!user) { navigate("/login", { state: { from: "/learn/" + slug } }); return; }
    let alive = true;
    Promise.all([api.course(slug), api.myCourses()]).then(([courseData, myData]) => {
      if (!alive) return;
      setData(courseData);
      const enrolled = myData.courses.find((course) => course.slug === slug);
      if (!enrolled) { navigate("/courses/" + slug); return; }
      const completedLessons = enrolled.completedLessons || [];
      setProgress({
        completedLessons,
        lastLessonId: enrolled.lastLessonId || "",
        watchTimeByLesson: enrolled.watchTimeByLesson || {}
      });
      const allLessons = courseData.course.modules.flatMap((unit) => unit.lessons);
      setActiveId(enrolled.lastLessonId || allLessons[0]?.id || "");
    }).catch((error) => setNotice(error.message)).finally(() => setLoading(false));
    return () => { alive = false; };
  }, [slug, user]);
  const allLessons = useMemo(() => data?.course.modules.flatMap((unit) => unit.lessons.map((lesson) => ({ ...lesson, module: unit.title }))) || [], [data]);
  const activeLesson = allLessons.find((lesson) => lesson.id === activeId);
  async function markComplete(completed, watchedSeconds) {
    try {
      const result = await api.progress(data.course.id, activeId, completed, watchedSeconds);
      setProgress(result);
      if (completed !== undefined) setNotice(completed ? "Nice work. That lesson is in your progress." : "Lesson marked as in progress.");
    } catch (error) { setNotice(error.message); }
  }
  function trackWatch(event) {
    const currentSecond = Math.floor(event.currentTarget.currentTime || 0);
    if (currentSecond >= 10 && currentSecond - lastSavedSecond.current >= 10) {
      lastSavedSecond.current = currentSecond;
      markComplete(undefined, currentSecond);
    }
  }
  function restoreLessonPosition(event) {
    const savedSecond = Math.floor(progress.watchTimeByLesson?.[activeId] || 0);
    const video = event.currentTarget;
    lastSavedSecond.current = savedSecond;
    if (savedSecond > 3 && (!video.duration || savedSecond < video.duration - 5)) video.currentTime = savedSecond;
  }
  useEffect(() => { lastSavedSecond.current = 0; }, [activeId]);
  if (loading || !data) return <PageLoading />;
  const completedCount = progress.completedLessons.length;
  const pct = allLessons.length ? Math.round(completedCount / allLessons.length * 100) : 0;
  return (
    <div className="learn-page">
      <div className="learn-topbar"><Link to="/" className="brand"><span className="brand-mark"><GraduationCap size={18} /></span><span>learnova<span className="brand-period">.</span></span></Link><span className="learn-course-title">{data.course.title}</span><Link to="/dashboard" className="learn-exit">My learning <ArrowRight size={15} /></Link></div>
      <div className="learn-layout">
        <section className="lesson-stage">
          <div className="lesson-breadcrumb"><Link to="/dashboard">My learning</Link><ChevronRight size={14} /><span>{activeLesson?.module}</span></div>
          <div className="video-frame">{activeLesson?.videoUrl ? <video key={activeLesson.id} src={activeLesson.videoUrl} controls playsInline onLoadedMetadata={restoreLessonPosition} onTimeUpdate={trackWatch} onEnded={(event) => markComplete(true, Math.floor(event.currentTarget.currentTime || 0))} /> : <div className="video-empty"><Play size={34} /><span>Lesson video is being prepared.</span></div>}</div>
          <div className="lesson-stage-footer"><div><span className="eyebrow">YOUR CURRENT LESSON{progress.watchTimeByLesson?.[activeId] ? " · " + Math.floor(progress.watchTimeByLesson[activeId] / 60) + " MIN WATCHED" : ""}</span><h1>{activeLesson?.title || "Choose a lesson to begin"}</h1><p>{activeLesson?.summary || "Pick any lesson from the course map."}</p></div><button className={cx("button", progress.completedLessons.includes(activeId) ? "button-complete" : "button-dark")} onClick={() => markComplete(!progress.completedLessons.includes(activeId))}>{progress.completedLessons.includes(activeId) ? <><Check size={16} /> Completed</> : <>Mark complete <Check size={16} /></>}</button></div>
          {notice && <p className="inline-notice learn-notice">{notice}</p>}
          <div className="lesson-navigation"><button disabled={!allLessons.findIndex((item) => item.id === activeId)} onClick={() => setActiveId(allLessons[Math.max(allLessons.findIndex((item) => item.id === activeId) - 1, 0)]?.id)}><ChevronRight className="flip-icon" size={16} /> Previous lesson</button><button onClick={() => setActiveId(allLessons[Math.min(allLessons.findIndex((item) => item.id === activeId) + 1, allLessons.length - 1)]?.id)}>Next lesson <ChevronRight size={16} /></button></div>
        </section>
        <aside className="lesson-sidebar">
          <div className="lesson-sidebar-head"><span className="eyebrow">YOUR COURSE MAP</span><h2>Keep your rhythm.</h2><div className="sidebar-progress-line"><span><strong>{pct}%</strong> complete</span><span>{completedCount}/{allLessons.length}</span></div><div className="progress-track"><span style={{ width: pct + "%" }} /></div></div>
          {data.course.modules.map((unit, unitIndex) => <div className="learn-module" key={unit.id || unit.title}><div className="learn-module-title"><span>{String(unitIndex + 1).padStart(2, "0")}</span><strong>{unit.title}</strong></div>{unit.lessons.map((lesson) => <button className={cx("learn-lesson", activeId === lesson.id && "active")} key={lesson.id} onClick={() => setActiveId(lesson.id)}><span className={cx("learn-lesson-icon", progress.completedLessons.includes(lesson.id) && "done")}>{progress.completedLessons.includes(lesson.id) ? <Check size={13} /> : <Play size={11} fill="currentColor" />}</span><span>{lesson.title}<small>{Math.ceil((lesson.durationSeconds || 0) / 60)} min</small></span></button>)}</div>)}
        </aside>
      </div>
    </div>
  );
}

function StudentDashboard({ user, sessionReady }) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  useEffect(() => {
    if (!sessionReady) return;
    if (!user) { navigate("/login"); return; }
    if (user.role === "instructor") { navigate("/teach"); return; }
    api.myCourses().then((data) => setCourses(data.courses)).catch(() => setCourses([])).finally(() => setLoading(false));
  }, [user, sessionReady]);
  if (!sessionReady || loading) return <PageLoading />;
  const totalLessons = courses.reduce((total, item) => total + item.lessonCount, 0);
  const completeLessons = courses.reduce((total, item) => total + item.completedCount, 0);
  return (
    <div className="dashboard-page page-frame">
      <div className="dashboard-greeting"><div><span className="eyebrow">YOUR LEARNING SPACE</span><h1>Welcome back, <em>{user?.name?.split(" ")[0] || "learner"}.</em></h1><p>A little progress goes a long way. Pick up where you left off.</p></div><div className="dashboard-greeting-icon"><Sparkles size={25} /></div></div>
      <div className="dashboard-stats"><StatCard icon={<BookOpen size={19} />} label="Courses in progress" value={courses.length} note="Your learning shelf" /><StatCard icon={<CircleCheck size={19} />} label="Lessons completed" value={completeLessons} note={totalLessons ? "Out of " + totalLessons + " in your courses" : "Ready when you are"} /><StatCard icon={<Clock3 size={19} />} label="Your pace" value="Steady" note="There is no rush here" /></div>
      <div className="dashboard-section-heading"><div><span className="eyebrow">YOUR SHELF</span><h2>Keep the good going.</h2></div><Link to="/catalog" className="button button-outline button-small">Find another course <Plus size={15} /></Link></div>
      {courses.length ? <div className="learning-list">{courses.map((course) => {
        const progressPct = course.lessonCount ? Math.round(course.completedCount / course.lessonCount * 100) : 0;
        return <Link to={"/learn/" + course.slug} className="learning-course" key={course.id}><div className="learning-course-thumb"><img src={course.thumbnailUrl} alt="" /><span><Play size={18} fill="currentColor" /></span></div><div className="learning-course-content"><div className="learning-course-meta"><span>{course.category}</span><span>{course.lessonCount} lessons</span></div><h3>{course.title}</h3><p>with {course.instructor?.name || "your instructor"}</p><div className="learning-progress"><div className="progress-track"><span style={{ width: progressPct + "%" }} /></div><small>{progressPct}% complete</small></div></div><span className="learning-continue">Continue <ArrowRight size={15} /></span></Link>;
      })}</div> : <EmptyState icon={<BookOpen size={22} />} title="Your shelf is waiting" description="Choose a course that feels useful and start learning in your own time." action={<Link to="/catalog" className="button button-dark">Explore courses <ArrowRight size={16} /></Link>} />}
    </div>
  );
}

function InstructorDashboard({ user, sessionReady }) {
  const [analytics, setAnalytics] = useState(null);
  const [courses, setCourses] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const refresh = () => Promise.all([api.analytics(), api.instructorCourses()]).then(([stats, owned]) => {
    setAnalytics(stats);
    setCourses(owned.courses);
  });
  useEffect(() => {
    if (!sessionReady) return;
    if (!user) { navigate("/login"); return; }
    if (user.role !== "instructor") { navigate("/dashboard"); return; }
    refresh().catch(() => {}).finally(() => setLoading(false));
  }, [user, sessionReady]);
  async function downloadCsv() {
    try {
      const response = await api.analyticsCsv();
      if (!response.ok) throw new Error("Please sign in again to export your report.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "learnova-instructor-analytics.csv";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) { window.alert(error.message); }
  }
  if (!sessionReady || loading) return <PageLoading />;
  const overview = analytics?.overview || {};
  const trendMax = Math.max(...(analytics?.enrollmentTrend || []).map((item) => item.learners), 1);
  return (
    <div className="instructor-page page-frame">
      <div className="instructor-topline"><div><span className="eyebrow">INSTRUCTOR STUDIO</span><h1>Make a little <em>impact.</em></h1><p>Welcome back, {user?.name?.split(" ")[0]}. Your classroom is ready.</p></div><button className="button button-dark" onClick={() => setShowForm(!showForm)}><Plus size={16} /> Create a course</button></div>
      {showForm && <CourseCreator onCreated={() => { setShowForm(false); refresh(); }} onCancel={() => setShowForm(false)} />}
      <div className="dashboard-stats instructor-stats"><StatCard icon={<BookOpen size={19} />} label="Your courses" value={overview.courses || 0} note={(overview.published || 0) + " published"} /><StatCard icon={<Users size={19} />} label="Learners reached" value={overview.learners || 0} note="Across your courses" /><StatCard icon={<CreditCard size={19} />} label="Course revenue" value={money(overview.revenueInPaise)} note={(overview.sales || 0) + " paid enrollments"} /><StatCard icon={<Star size={19} />} label="Learner rating" value={overview.averageRating ? overview.averageRating.toFixed(1) : "—"} note="Across published courses" /></div>
      <div className="instructor-dashboard-grid">
        <section className="content-panel instructor-courses-panel"><div className="panel-title-row"><div><span className="eyebrow">YOUR CLASSROOM</span><h2>Courses you are shaping</h2></div><button className="button button-outline button-small" onClick={downloadCsv}><Download size={14} /> Export CSV</button></div>
          {courses.length ? <div className="instructor-course-list">{courses.map((course) => <div className="instructor-course-row" key={course.id}><div className="instructor-course-thumb">{course.thumbnailUrl ? <img src={course.thumbnailUrl} alt="" /> : <BookOpen size={19} />}</div><div className="instructor-course-title"><strong>{course.title}</strong><span>{course.lessonCount} lessons · {course.learners} learners</span></div><span className={cx("status-pill", course.status === "published" && "published")}>{course.status}</span><strong className="instructor-course-money">{money(course.revenueInPaise)}</strong><Link to={"/courses/" + course.slug} aria-label={"View " + course.title}><ArrowUpRight size={16} /></Link></div>)}</div> : <div className="small-empty"><span className="small-empty-icon"><GraduationCap size={20} /></span><strong>Your first course starts with an idea.</strong><p>Share what you know. We’ll help you shape it into lessons.</p><button className="text-link" onClick={() => setShowForm(true)}>Create your first course <ArrowRight size={15} /></button></div>}
        </section>
        <section className="content-panel chart-panel"><div className="panel-title-row"><div><span className="eyebrow">A LITTLE MOMENTUM</span><h2>New learners</h2></div><BarChart3 size={19} /></div>
          {analytics?.enrollmentTrend?.length ? <div className="bar-chart">{analytics.enrollmentTrend.map((item) => <div className="bar-column" key={item.month}><span className="bar-value">{item.learners}</span><div className="bar-shell"><span style={{ height: Math.max(8, Math.round(item.learners / trendMax * 100)) + "%" }} /></div><small>{item.month.slice(5)}</small></div>)}</div> : <div className="chart-empty"><BarChart3 size={25} /><span>Your learner trend will show up here.</span></div>}
          <p className="chart-caption">Monthly enrollment activity across your courses.</p>
        </section>
      </div>
      <div className="studio-tip"><span className="studio-tip-icon"><Sparkles size={17} /></span><p><strong>A note for your next lesson</strong><br />The best courses start with one clear promise. Tell learners what they’ll be able to do by the end.</p><button onClick={() => setShowForm(true)}>Plan a course <ArrowRight size={15} /></button></div>
    </div>
  );
}

function CourseCreator({ onCreated, onCancel }) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Development");
  const [level, setLevel] = useState("Beginner");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [price, setPrice] = useState("0");
  const [outcomes, setOutcomes] = useState("");
  const [moduleTitle, setModuleTitle] = useState("Start here");
  const [lessons, setLessons] = useState([{ title: "", videoUrl: demoVideo, summary: "", durationSeconds: 0, isPreview: true }]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  async function uploadFile(event, kind) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const result = await api.upload(file);
      if (kind === "thumbnail") setThumbnailUrl(result.url);
      else setLessons((current) => current.map((lesson, index) => index === Number(kind) ? { ...lesson, videoUrl: result.url } : lesson));
    } catch (uploadError) { setError(uploadError.message); }
    finally { setUploading(false); event.target.value = ""; }
  }
  function changeLesson(index, key, value) {
    setLessons((current) => current.map((lesson, item) => item === index ? { ...lesson, [key]: value } : lesson));
  }
  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const created = await api.createCourse({
        title, subtitle, description, category, level, language: "English", thumbnailUrl,
        priceInPaise: Math.round(Number(price || 0) * 100),
        learningOutcomes: outcomes.split("\n").map((item) => item.trim()).filter(Boolean),
        modules: [{ title: moduleTitle, lessons: lessons.map((lesson) => ({ ...lesson, durationSeconds: Number(lesson.durationSeconds || 0) })) }]
      });
      await api.publishCourse(created.course.id);
      onCreated();
    } catch (createError) { setError(createError.message); }
    finally { setBusy(false); }
  }
  return (
    <form className="course-creator content-panel" onSubmit={submit}>
      <div className="creator-heading"><div><span className="eyebrow">A NEW IDEA TAKES SHAPE</span><h2>Create a course</h2><p>Start simple. You can make it more detailed as you go.</p></div><button className="icon-button" type="button" onClick={onCancel} aria-label="Close form"><X size={19} /></button></div>
      <div className="creator-grid">
        <label className="field full"><span>Course title</span><input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. A calmer way to plan your week" minLength={4} maxLength={120} required /></label>
        <label className="field full"><span>Short promise</span><input value={subtitle} onChange={(event) => setSubtitle(event.target.value)} placeholder="What will learners be able to do?" minLength={8} maxLength={180} required /></label>
        <label className="field full"><span>Course description</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Set expectations and tell people why this matters." minLength={20} maxLength={6000} required /></label>
        <label className="field"><span>Category</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option>Development</option><option>Design</option><option>Business</option><option>Personal growth</option><option>Creative practice</option><option>Technology</option></select></label>
        <label className="field"><span>Level</span><select value={level} onChange={(event) => setLevel(event.target.value)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option><option>All levels</option></select></label>
        <label className="field"><span>Price in INR</span><input type="number" min="0" step="1" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0 for free" required /></label>
        <div className="field"><span>Cover image</span><div className="upload-row"><input value={thumbnailUrl} onChange={(event) => setThumbnailUrl(event.target.value)} placeholder="Paste an image URL" /><label className="upload-button"><Upload size={15} /> Upload<input type="file" accept="image/*" onChange={(event) => uploadFile(event, "thumbnail")} /></label></div></div>
        <label className="field full"><span>What will learners take away? <small>One outcome per line</small></span><textarea value={outcomes} onChange={(event) => setOutcomes(event.target.value)} placeholder={"Plan a focused project\nShare your work with clarity"} /></label>
        <label className="field full"><span>Part or module name</span><input value={moduleTitle} onChange={(event) => setModuleTitle(event.target.value)} required /></label>
        <div className="field full lesson-builder"><span>Lessons</span>
          {lessons.map((lesson, index) => <div className="lesson-builder-row" key={index}><span className="lesson-builder-index">{String(index + 1).padStart(2, "0")}</span><div className="lesson-builder-inputs"><input value={lesson.title} onChange={(event) => changeLesson(index, "title", event.target.value)} placeholder="Lesson title" required /><div className="upload-row"><input value={lesson.videoUrl} onChange={(event) => changeLesson(index, "videoUrl", event.target.value)} placeholder="Video URL" type="url" required /><label className="upload-button"><Upload size={15} /> Video<input type="file" accept="video/*" onChange={(event) => uploadFile(event, String(index))} /></label></div><input value={lesson.summary} onChange={(event) => changeLesson(index, "summary", event.target.value)} placeholder="What happens in this lesson? (optional)" /></div><button className="icon-button remove-lesson" type="button" onClick={() => setLessons((current) => current.length === 1 ? current : current.filter((_, item) => item !== index))} aria-label="Remove lesson"><X size={16} /></button></div>)}
          <button className="text-link add-lesson" type="button" onClick={() => setLessons((current) => [...current, { title: "", videoUrl: demoVideo, summary: "", durationSeconds: 0, isPreview: false }])}><Plus size={15} /> Add another lesson</button>
        </div>
      </div>
      {error && <p className="form-error">{error}</p>}
      {uploading && <p className="upload-progress"><span className="spinner-small" /> Uploading your file…</p>}
      <div className="creator-actions"><button type="button" className="button button-outline" onClick={onCancel}>Cancel</button><button type="submit" className="button button-dark" disabled={busy || uploading}>{busy ? "Publishing…" : "Publish course"} <ArrowRight size={16} /></button></div>
      <p className="creator-footnote"><ShieldCheck size={14} /> Your course is published as soon as you submit it.</p>
    </form>
  );
}

function StatCard({ icon, label, value, note }) {
  return <div className="stat-card"><span className="stat-icon">{icon}</span><span className="stat-label">{label}</span><strong>{value}</strong><small>{note}</small></div>;
}

function AuthPage({ mode, setUser }) {
  const isRegister = mode === "register";
  const [searchParams] = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [role, setRole] = useState(searchParams.get("role") === "instructor" ? "instructor" : "student");
  const [challenge, setChallenge] = useState(null);
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [actionLink, setActionLink] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  async function submit(event) {
    event.preventDefault();
    setError(""); setSuccess(""); setActionLink(""); setBusy(true);
    try {
      if (challenge) {
        const result = challenge.purpose === "login" ? await api.verifyLogin(email, code, challenge.challengeToken) : await api.verifyEmail(email, code);
        setUser(result.user);
        navigate(location.state?.from || (result.user.role === "instructor" ? "/teach" : "/dashboard"));
      } else if (forgot) {
        const result = await api.forgotPassword(email);
        setSuccess(result.message);
        setActionLink(result.developmentLink || "");
      } else if (isRegister) {
        const result = await api.register({ name, email, password, role });
        if (result.requiresOtp) {
          setChallenge({ purpose: result.purpose || "verify-email", challengeToken: result.challengeToken });
          setCode("");
          setSuccess(result.developmentCode ? `${result.message} Development code: ${result.developmentCode}` : result.message);
        } else setSuccess(result.message);
      } else {
        const result = await api.login(email, password);
        if (result.requiresOtp) {
          setChallenge({ purpose: result.purpose || "verify-email", challengeToken: result.challengeToken });
          setCode("");
          setSuccess(result.developmentCode ? `${result.message} Development code: ${result.developmentCode}` : result.message);
        } else {
          setUser(result.user);
          navigate(location.state?.from || (result.user.role === "instructor" ? "/teach" : "/dashboard"));
        }
      }
    } catch (submitError) { setError(submitError.message); }
    finally { setBusy(false); }
  }
  async function resendCode() {
    setError(""); setSuccess(""); setResending(true);
    try {
      const result = await api.resendOtp(email, challenge?.purpose || "verify-email", challenge?.challengeToken);
      setSuccess(result.developmentCode ? `${result.message} Development code: ${result.developmentCode}` : result.message);
    } catch (resendError) { setError(resendError.message); }
    finally { setResending(false); }
  }
  return (
    <div className="auth-page">
      <div className="auth-art"><div className="auth-art-image" /><div className="auth-art-copy"><span className="eyebrow">TAKE YOUR TIME</span><h2>Curiosity has a way of finding <em>somewhere.</em></h2><p>One thoughtful course can change how you see the next thing.</p><div className="auth-art-tag"><Sparkles size={15} /> A little learning goes a long way</div></div></div>
      <div className="auth-panel-wrap"><form className="auth-panel" onSubmit={submit}>
        <Link to="/" className="auth-back"><ChevronRight className="flip-icon" size={15} /> Back home</Link>
        <span className="eyebrow">{challenge ? "A QUICK CHECK" : forgot ? "A FRESH START" : isRegister ? "YOUR NEXT CHAPTER" : "GOOD TO SEE YOU"}</span>
        <h1>{challenge ? challenge.purpose === "login" ? "Confirm your sign-in." : "Check your inbox." : forgot ? "Let's get you back in." : isRegister ? "Start where you are." : "Welcome back."}</h1>
        <p className="auth-intro">{challenge ? <>We sent a six-digit code to <strong>{email}</strong>. It expires in 10 minutes.</> : forgot ? "Enter your email and we’ll send a reset link if your account exists." : isRegister ? "Make a little space for something new." : "Your next lesson is right where you left it."}</p>
        {!challenge && isRegister && !forgot && <div className="role-picker"><button type="button" className={role === "student" ? "active" : ""} onClick={() => setRole("student")}><BookOpen size={16} /> I want to learn</button><button type="button" className={role === "instructor" ? "active" : ""} onClick={() => setRole("instructor")}><GraduationCap size={16} /> I want to teach</button></div>}
        {!challenge && isRegister && !forgot && <label className="field"><span>Your name</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="How should we call you?" autoComplete="name" minLength={2} required /></label>}
        {!challenge && <label className="field"><span>Email address</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>}
        {challenge && <label className="field otp-field"><span>Six-digit code</span><input className="otp-input" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" aria-label="Six-digit email code" required /></label>}
        {!challenge && !forgot && <label className="field"><span>Password</span><div className="password-input"><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" autoComplete={isRegister ? "new-password" : "current-password"} minLength={isRegister ? 8 : undefined} required /><Lock size={15} /></div></label>}
        {!challenge && !isRegister && !forgot && <button type="button" className="forgot-link" onClick={() => { setForgot(true); setError(""); setSuccess(""); }}>Forgot password?</button>}
        {error && <div className="form-error"><span>!</span>{error}</div>}
        {success && <div className="form-success"><CircleCheck size={16} /><span>{success}{actionLink && <><br /><a href={actionLink}>Open the development link</a></>}</span></div>}
        <button className="button button-dark button-full auth-submit" type="submit" disabled={busy || (challenge && code.length !== 6)}>{busy ? "One moment…" : challenge ? challenge.purpose === "login" ? "Confirm sign-in" : "Verify email" : forgot ? "Send reset link" : isRegister ? "Create your account" : "Log in"} <ArrowRight size={16} /></button>
        {challenge && <button type="button" className="resend-code" onClick={resendCode} disabled={resending}>{resending ? "Sending another code…" : "Didn’t get it? Send a new code"}</button>}
        <div className="auth-switch">{challenge ? <button type="button" onClick={() => { setChallenge(null); setCode(""); setError(""); setSuccess(""); }}>Use a different account</button> : forgot ? <button type="button" onClick={() => setForgot(false)}>Back to login</button> : isRegister ? <>Already have an account? <Link to="/login">Log in</Link></> : <>New around here? <Link to="/register">Make an account</Link></>}</div>
        {!challenge && isRegister && <p className="auth-legal">By joining, you agree to be thoughtful with your time and kind to other learners.</p>}
      </form></div>
    </div>
  );
}

function VerifyEmailPage({ setUser }) {
  const [search] = useSearchParams();
  const [status, setStatus] = useState("Verifying your email…");
  const navigate = useNavigate();
  useEffect(() => {
    api.verifyEmailToken(search.get("token") || "").then((result) => {
      setUser(result.user);
      setStatus(result.message);
      setTimeout(() => navigate("/dashboard"), 900);
    }).catch((error) => setStatus(error.message));
  }, []);
  return <div className="center-page"><div className="center-card"><span className="success-mark"><Mail size={23} /></span><span className="eyebrow">ONE SMALL STEP</span><h1>{status.includes("Welcome") ? "You're in." : "Checking your link."}</h1><p>{status}</p>{status.includes("invalid") && <Link to="/login" className="button button-dark">Back to login <ArrowRight size={15} /></Link>}</div></div>;
}

function ResetPasswordPage() {
  const [search] = useSearchParams();
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try { const result = await api.resetPassword(search.get("token") || "", password); setNotice(result.message); }
    catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }
  return <div className="center-page"><form className="center-card reset-card" onSubmit={submit}><span className="success-mark"><Lock size={22} /></span><span className="eyebrow">A NEW PASSWORD</span><h1>Choose a fresh one.</h1><p>Make it at least eight characters long.</p><label className="field"><span>New password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} required /></label>{notice && <p className="inline-notice">{notice}</p>}<button className="button button-dark button-full" disabled={busy}>{busy ? "Saving…" : "Update password"} <ArrowRight size={15} /></button><Link to="/login" className="text-link">Back to login</Link></form></div>;
}

function EmptyState({ icon, title, description, action }) {
  return <div className="empty-state"><span className="empty-icon">{icon || <Sparkles size={22} />}</span><h3>{title}</h3><p>{description}</p>{action}</div>;
}

function PageLoading() {
  return <div className="page-loading"><span className="loader" /><p>Making a little room…</p></div>;
}

function NotFoundPage() {
  return <div className="center-page"><div className="center-card"><span className="eyebrow">A SMALL DETOUR</span><h1>That page wandered off.</h1><p>Let's help you find something good.</p><Link to="/" className="button button-dark">Back to Learnova <ArrowRight size={15} /></Link></div></div>;
}

export default App;

