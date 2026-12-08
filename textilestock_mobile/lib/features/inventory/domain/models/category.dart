class Category {
  final String id;
  final String name;
  final String? color;

  Category({required this.id, required this.name, this.color});

  factory Category.fromJson(Map<String, dynamic> json) {
    return Category(
      id: json['id'] as String,
      name: json['name'] as String? ?? 'Unnamed',
      color: json['color'] as String?,
    );
  }
}
